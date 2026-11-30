import importlib

import pytest


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setenv("APP_ENV", "testing")
    app = importlib.import_module("app").create_app(
        {"PHISHIELD_ADMIN_TOKEN": "test-admin-token"}
    )
    assert app.config["SQLALCHEMY_DATABASE_URI"] == "sqlite:///:memory:"
    db = importlib.import_module("extensions").db
    with app.app_context():
        db.create_all()
    return app.test_client()


def csrf(client):
    response = client.get("/api/auth/csrf")
    assert response.status_code == 200
    return response.json["csrf_token"]
