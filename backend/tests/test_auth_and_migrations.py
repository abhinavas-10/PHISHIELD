"""Authentication, ownership, and SQLite migration preservation tests."""

import importlib
import shutil
import sqlite3
import pytest

from conftest import csrf


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setenv("APP_ENV", "testing")
    app = importlib.import_module("app").create_app(
        {"PHISHIELD_ADMIN_TOKEN": "test-admin-token"}
    )
    db = importlib.import_module("extensions").db
    with app.app_context():
        db.create_all()
    return app.test_client()


def test_auth_csrf_and_isolation(api, monkeypatch):
    auth = importlib.import_module("routes.auth_routes")
    prediction = importlib.import_module("routes.prediction_routes")
    monkeypatch.setattr(prediction, "predict_url", lambda url: {
        "prediction": "Safe", "confidence": 81.25, "risk": "Low",
        "model": "test-model", "risk_score": 18.75,
    })
    registration = api.post("/api/auth/register", json={"email": "a@example.com", "password": "Long-Password-123"},
                            headers={"X-CSRFToken": csrf(api)})
    assert registration.status_code == 201
    first_user_id = registration.json["data"]["user"]["id"]
    assert api.get("/api/auth/me").json["data"]["user"]["email"] == "a@example.com"
    response = api.post("/api/predict", json={"url": "https://a.example/path"},
                        headers={"X-CSRFToken": csrf(api)})
    assert response.status_code == 200
    first_id = response.json["data"]["id"]
    with api.application.app_context():
        first_scan = prediction.PredictionHistory.query.get(first_id)
        assert first_scan.user_id == first_user_id
        anonymous = prediction.PredictionHistory(
            url="https://anonymous.example", prediction="Safe", confidence=90,
            risk="Low", reason="legacy",
        )
        prediction.db.session.add(anonymous)
        prediction.db.session.commit()
        anonymous_id = anonymous.id

    history = api.get("/api/history")
    assert [row["id"] for row in history.json["data"]["scans"]] == [first_id]
    assert api.get("/api/dashboard/stats").json["data"]["total_scans"] == 1
    assert api.get("/api/history/export").status_code == 200
    assert api.delete(f"/api/history/{anonymous_id}", headers={"X-CSRFToken": csrf(api)}).status_code == 404

    assert api.post("/api/auth/logout", headers={"X-CSRFToken": csrf(api)}).status_code == 200
    assert api.get("/api/history").status_code == 401
    assert api.post("/api/auth/login", json={"email": "a@example.com", "password": "Long-Password-123"},
                    headers={"X-CSRFToken": csrf(api)}).status_code == 200
    assert api.post("/api/auth/logout").status_code == 400
    assert api.get("/api/auth/me").json["data"]["user"]["email"] == "a@example.com"
    assert api.post("/api/auth/logout", headers={"X-CSRFToken": csrf(api)}).status_code == 200

    assert api.post("/api/auth/register", json={"email": "b@example.com", "password": "Long-Password-456"},
                    headers={"X-CSRFToken": csrf(api)}).status_code == 201
    assert api.get("/api/history").json["data"]["scans"] == []
    assert api.get("/api/dashboard/stats").json["data"]["total_scans"] == 0
    assert api.delete(f"/api/history/{first_id}", headers={"X-CSRFToken": csrf(api)}).status_code == 404
    assert api.get("/api/admin/overview", headers={"Authorization": "Bearer test-admin-token"}).status_code == 200


def test_csrf_rejects_state_changes(api):
    assert api.post("/api/auth/register", json={
        "email": "csrf@example.com", "password": "Long-Password-123",
    }).status_code == 400
    assert api.get("/api/history").status_code == 401


def test_migration_preserves_existing_records(tmp_path):
    source = importlib.import_module("pathlib").Path(__file__).parents[1] / "database.db"
    disposable = tmp_path / "legacy-copy.db"
    shutil.copy2(source, disposable)
    with sqlite3.connect(disposable) as connection:
        before = connection.execute(
            "SELECT id,url,prediction,confidence,risk,reason,created_at FROM prediction_history ORDER BY id"
        ).fetchall()
        assert "user_id" not in {row[1] for row in connection.execute("PRAGMA table_info(prediction_history)")}

    import migrate_db
    migrate_db.migrate(disposable)
    with sqlite3.connect(disposable) as connection:
        after = connection.execute(
            "SELECT id,url,prediction,confidence,risk,reason,created_at FROM prediction_history ORDER BY id"
        ).fetchall()
        ownership = connection.execute("SELECT user_id FROM prediction_history").fetchall()
        assert before == after
        assert len(before) == len(after)
        assert all(row[0] is None for row in ownership)
        assert connection.execute("PRAGMA foreign_key_check").fetchall() == []
        assert connection.execute("SELECT revision FROM schema_migrations").fetchall() == [
            ("0001_users_scan_ownership",)
        ]
