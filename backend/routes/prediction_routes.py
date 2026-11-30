from flask import Blueprint, current_app, jsonify, request

from extensions import db, limiter
from feature_extractor import SUSPICIOUS_KEYWORDS, extract_features
from models.prediction import PredictionHistory
from predict import predict_url
from utils.explanation import generate_explanation
from utils.url_validator import normalize_url, redact_url, validate_url
from routes.auth_routes import current_user


prediction_bp = Blueprint(
    "prediction",
    __name__,
)


@prediction_bp.post("/predict")
@limiter.limit("20 per minute", override_defaults=False)
def predict():
    """Analyze a URL and return its phishing prediction."""

    # Make sure the request contains JSON.
    if not request.is_json:
        return jsonify(
            {
                "status": "error",
                "message": "Request must contain JSON data.",
            }
        ), 400

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify(
            {
                "status": "error",
                "message": "Invalid JSON request body.",
            }
        ), 400

    url = data.get("url")

    # Validate URL input.
    is_valid, validation_message = validate_url(url)

    if not is_valid:
        return jsonify(
            {
                "status": "error",
                "message": validation_message,
            }
        ), 400

    url = normalize_url(url)

    # Respect the configured maximum URL length.
    if len(url) > current_app.config["MAX_URL_LENGTH"]:
        return jsonify(
            {
                "status": "error",
                "message": "URL exceeds the maximum allowed length.",
            }
        ), 400

    try:
        # Run the trained ML model.
        prediction_result = predict_url(url)

        prediction = prediction_result["prediction"]

        # Extract URL features for explanation generation.
        features = extract_features(url)

        explanation = generate_explanation(
            features,
            prediction,
        )
        lower_url = url.lower()
        detected_keywords = sorted(word for word in SUSPICIOUS_KEYWORDS if word in lower_url)

        # Store the scan in SQLite.
        history = PredictionHistory(
            user_id=current_user().id if current_user() else None,
            url=redact_url(url),
            prediction=prediction,
            confidence=prediction_result["confidence"],
            risk=prediction_result["risk"],
            reason=explanation["summary"],
        )

        db.session.add(history)
        db.session.commit()

        return jsonify(
            {
                "status": "success",
                "data": {
                    "id": history.id,
                    "url": history.url,
                    "prediction": prediction,
                    "confidence": prediction_result[
                        "confidence"
                    ],
                    "risk": prediction_result["risk"],
                    "risk_score": prediction_result.get("risk_score"),
                    "explanation_type": "lexical_observations",
                    "matched_keywords": detected_keywords,
                    "model": prediction_result["model"],
                    "summary": explanation["summary"],
                    "reasons": explanation["reasons"],
                    "warnings": explanation["warnings"],
                    "features": features,
                    "created_at": history.created_at.isoformat(),
                },
            }
        ), 200

    except FileNotFoundError:
        return jsonify(
            {
                "status": "error",
                "message": (
                    "Machine-learning model is not available."
                ),
            }
        ), 503

    except Exception as error:
        db.session.rollback()

        current_app.logger.error("URL prediction failed (%s).", type(error).__name__)

        return jsonify(
            {
                "status": "error",
                "message": (
                    "Unable to analyze the URL right now."
                ),
            }
        ), 500
