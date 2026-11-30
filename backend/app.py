from hmac import compare_digest
import secrets

from itsdangerous import BadSignature, URLSafeTimedSerializer

from flask import Flask, jsonify, request, session
from flask_cors import CORS

from config import get_config
from extensions import db, limiter
from models.prediction import PredictionHistory
from models.user import User
from routes.history_routes import history_bp
from routes.prediction_routes import prediction_bp
from routes.dashboard_routes import dashboard_bp
from routes.export_routes import export_bp
from routes.admin_routes import admin_bp
from routes.maintenance_routes import maintenance_bp
from routes.auth_routes import auth_bp, current_user

def create_app(config_overrides=None):
    """Create and configure the Flask application."""

    app = Flask(__name__)

    # Load environment-specific configuration.
    app.config.from_object(get_config())
    if config_overrides:
        app.config.update(config_overrides)

    limiter.init_app(app)

    if app.config.get("TESTING") and not app.config.get("SECRET_KEY"):
        app.config["SECRET_KEY"] = "test-only-secret"
    if not app.config.get("SECRET_KEY"):
        raise RuntimeError("SECRET_KEY must be configured before creating the application.")

    csrf_serializer = URLSafeTimedSerializer(
        app.config["SECRET_KEY"], salt="phishield-csrf-v1"
    )

    @app.before_request
    def authorize_private_api():
        if request.method == "OPTIONS":
            return None
        if request.blueprint == admin_bp.name or request.blueprint == maintenance_bp.name:
            configured = app.config["PHISHIELD_ADMIN_TOKEN"]
            scheme, _, supplied = request.headers.get("Authorization", "").partition(" ")
            if configured and scheme.lower() == "bearer" and compare_digest(configured.encode(), supplied.encode()):
                return None
            return jsonify(status="error", message="Administrative access required."), 401, {"WWW-Authenticate": "Bearer"}
        if request.blueprint in {history_bp.name, dashboard_bp.name, export_bp.name}:
            if current_user() is None:
                return jsonify(status="error", message="Sign in to access scan history."), 401
        if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.blueprint not in {
            admin_bp.name, maintenance_bp.name,
        }:
            nonce = session.get("_csrf_nonce")
            supplied = request.headers.get("X-CSRFToken", "")
            try:
                token_nonce = csrf_serializer.loads(supplied, max_age=3600)
            except BadSignature:
                token_nonce = None
            if not nonce or not token_nonce or not compare_digest(nonce, token_nonce):
                return jsonify(status="error", message="CSRF token is missing or invalid."), 400

    @app.after_request
    def prevent_api_caching(response):
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(413)
    def request_too_large(error):
        return jsonify(status="error", message="Request body is too large."), 413

    @app.errorhandler(429)
    def too_many_requests(error):
        return jsonify(status="error", message="Too many requests. Please try again shortly."), 429

    # Initialize SQLAlchemy.
    db.init_app(app)

    # Allow the React frontend to communicate with Flask.
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": [app.config["FRONTEND_URL"]],
                "supports_credentials": True,
                "allow_headers": ["Content-Type", "X-CSRFToken"],
            }
        },
    )

    # Register prediction API routes.
    app.register_blueprint(
        prediction_bp,
        url_prefix="/api",
    )

    # Register history API routes.
    app.register_blueprint(
        history_bp,
        url_prefix="/api",
    )
    app.register_blueprint(
    dashboard_bp,
    url_prefix="/api",
    )
    app.register_blueprint(
    export_bp,
    url_prefix="/api",
    )
    app.register_blueprint(
    admin_bp,
    url_prefix="/api",
    )
    app.register_blueprint(
    maintenance_bp,
    url_prefix="/api",
    )
    app.register_blueprint(auth_bp, url_prefix="/api")
    app.extensions["phishield_csrf_serializer"] = csrf_serializer
    @app.get("/api/health")
    @limiter.exempt
    def health_check():
        """Return the current backend health status."""

        return jsonify(
            {
                "status": "success",
                "message": "Phishing Detection API is running.",
            }
        )

    @app.errorhandler(404)
    def not_found(error):
        """Handle requests to unknown endpoints."""

        return jsonify(
            {
                "status": "error",
                "message": "The requested endpoint was not found.",
            }
        ), 404

    @app.errorhandler(500)
    def internal_server_error(error):
        """Handle unexpected server errors."""

        return jsonify(
            {
                "status": "error",
                "message": "An internal server error occurred.",
            }
        ), 500

    return app


app = create_app()


if __name__ == "__main__":
    import os

    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 5000)),
        debug=False,
    )
