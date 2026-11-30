"""Prediction contract tests. Never open the working database."""

import importlib

import pytest
from conftest import csrf


def test_prediction_contract_and_persistence(api, monkeypatch):
    routes = importlib.import_module("routes.prediction_routes")
    monkeypatch.setattr(routes, "predict_url", lambda url: {
        "prediction": "Phishing", "confidence": 87.5, "risk": "High",
        "model": "Random Forest",
    })
    response = api.post("/api/predict", json={"url": "https://example.test/verify"}, headers={"X-CSRFToken": csrf(api)})
    assert response.status_code == 200
    assert response.json["status"] == "success"
    data = response.json["data"]
    assert {
        "id", "url", "prediction", "confidence", "risk", "model", "summary",
        "reasons", "warnings", "features", "created_at",
    } <= data.keys()
    assert (data["prediction"], data["confidence"], data["risk"]) == ("Phishing", 87.5, "High")
    assert data["features"]["has_https"] == 1
    with api.application.app_context():
        row = routes.db.session.get(routes.PredictionHistory, data["id"])
        assert row.url == data["url"]


@pytest.mark.parametrize("body", [{}, {"url": 1}, {"url": "example.test"}, {"url": "ftp://example.test"}])
def test_invalid_request_contract(api, body):
    response = api.post("/api/predict", json=body)
    assert response.status_code == 400
    assert response.json["status"] == "error"


def test_missing_model_contract(api, monkeypatch):
    def missing_model(url):
        raise FileNotFoundError()

    monkeypatch.setattr(importlib.import_module("routes.prediction_routes"), "predict_url", missing_model)
    response = api.post("/api/predict", json={"url": "https://example.test"}, headers={"X-CSRFToken": csrf(api)})
    assert response.status_code == 503
    assert response.json["status"] == "error"


@pytest.mark.parametrize("url", [
    "https://[invalid", "https://example.test:99999",
    "https://user@example.test", "https://example.test/\u0000path",
])
def test_invalid_url_returns_json(api, url):
    response = api.post("/api/predict", json={"url": url})
    assert response.status_code == 400
    assert response.json["status"] == "error"


@pytest.mark.parametrize(("method", "path"), [
    ("GET", "/api/history"), ("GET", "/api/history/export"),
    ("GET", "/api/dashboard/stats"), ("GET", "/api/admin/overview"),
    ("DELETE", "/api/history/1"), ("DELETE", "/api/admin/scans/1"),
    ("DELETE", "/api/maintenance/scans"),
])
def test_private_routes_require_authorization(api, method, path):
    response = api.open(path, method=method)
    assert response.status_code == 401
    assert response.headers["Cache-Control"] == "no-store"


def test_redaction_preserves_model_input_and_legacy_records(api, monkeypatch):
    routes = importlib.import_module("routes.prediction_routes")
    submitted_url = "https://example.test/verify?token=private-value#fragment-value"
    legacy_url = "https://example.test/legacy?key=old-private-value"

    def predict(url):
        assert url == submitted_url
        return {
            "prediction": "Phishing", "confidence": 87.5, "risk": "High",
            "model": "Random Forest", "risk_score": 87.5,
        }

    monkeypatch.setattr(routes, "predict_url", predict)
    response = api.post("/api/predict", json={"url": submitted_url}, headers={"X-CSRFToken": csrf(api)})
    assert response.status_code == 200
    data = response.json["data"]
    assert data["url"] == "https://example.test/verify"
    assert data["risk_score"] == 87.5
    assert data["matched_keywords"] == ["verify"]
    assert response.headers["Cache-Control"] == "no-store"

    with api.application.app_context():
        new_scan = routes.db.session.get(routes.PredictionHistory, data["id"])
        assert new_scan.url == data["url"]
        legacy_scan = routes.PredictionHistory(
            url=legacy_url, prediction="Safe", confidence=99, risk="Low", reason="Legacy",
        )
        routes.db.session.add(legacy_scan)
        routes.db.session.commit()
        legacy_id = legacy_scan.id

    headers = {"Authorization": "Bearer test-admin-token"}
    assert api.get("/api/history", headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert api.get("/api/history", headers=headers).status_code == 401
    for path in ["/api/admin/overview"]:
        response = api.get(path, headers=headers)
        assert response.status_code == 200
        assert "https://example.test/legacy" in response.text
        assert "private-value" not in response.text
    with api.application.app_context():
        assert routes.db.session.get(routes.PredictionHistory, legacy_id).url == legacy_url


def test_rate_limit_and_body_limit(api):
    headers = {"X-CSRFToken": csrf(api)}
    oversized = api.post("/api/predict", json={"url": "x" * (16 * 1024)}, headers=headers)
    assert oversized.status_code == 413
    for _ in range(19):
        assert api.post("/api/predict", json={}, headers=headers).status_code == 400
    response = api.post("/api/predict", json={}, headers=headers)
    assert response.status_code == 429
    assert "Retry-After" in response.headers


def test_saved_model_scores_previously_allowlisted_domain(api):
    predictor = importlib.import_module("predict").get_predictor()
    extractor = importlib.import_module("feature_extractor")
    url = "https://google.com/verify"
    assert predictor.feature_names == extractor.feature_names()
    features = predictor.prepare_features(url)
    label = predictor.model.predict(features)[0]
    scores = dict(zip(predictor.model.classes_, predictor.model.predict_proba(features)[0], strict=True))
    response = api.post("/api/predict", json={"url": url}, headers={"X-CSRFToken": csrf(api)})
    assert response.status_code == 200
    data = response.json["data"]
    assert data["prediction"] == ("Safe" if label == 1 else "Phishing")
    assert data["confidence"] == round(scores[label] * 100, 2)
    assert data["risk_score"] == round(scores[0] * 100, 2)
    assert data["explanation_type"] == "lexical_observations"


