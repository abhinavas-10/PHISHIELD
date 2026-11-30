from pathlib import Path

import joblib
import pandas as pd

from feature_extractor import extract_features


BASE_DIR = Path(__file__).resolve().parent

MODEL_PATH = (
    BASE_DIR
    / "trained_model"
    / "model.pkl"
)


class PhishingPredictor:
    """Load the trained model and perform URL predictions."""

    def __init__(self, model_path=MODEL_PATH):
        self.model_path = Path(model_path)

        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Model not found: {self.model_path}"
            )

        package = joblib.load(self.model_path)

        self.model = package["model"]
        self.feature_names = package["feature_names"]
        self.model_name = package["model_name"]

    def prepare_features(self, url):
        """Extract and arrange URL features for the model."""

        features = extract_features(url)

        feature_data = {
            name: features.get(name, 0)
            for name in self.feature_names
        }

        return pd.DataFrame(
            [feature_data],
            columns=self.feature_names,
        )

    def predict(self, url):
        """Predict whether a URL is legitimate or phishing."""

        # Prepare features for the ML model.
        feature_data = self.prepare_features(url)

        prediction = self.model.predict(
            feature_data
        )[0]

        probabilities = self.model.predict_proba(
            feature_data
        )[0]

        # Dataset label mapping:
        # 0 = phishing
        # 1 = legitimate / safe.
        probability_by_class = dict(zip(self.model.classes_, probabilities, strict=True))
        phishing_probability = probability_by_class[0]
        legitimate_probability = probability_by_class[1]

        if prediction == 1:
            result = "Safe"
            confidence = legitimate_probability * 100
            risk = self._calculate_risk(
                phishing_probability
            )
        else:
            result = "Phishing"
            confidence = phishing_probability * 100
            risk = self._calculate_risk(
                phishing_probability
            )

        return {
            "prediction": result,
            "confidence": round(
                confidence,
                2,
            ),
            "risk": risk,
            "risk_score": round(phishing_probability * 100, 2),
            "model": self.model_name,
        }

    @staticmethod
    def _calculate_risk(
        phishing_probability,
    ):
        """Convert phishing probability into a risk level."""

        probability = phishing_probability * 100

        if probability >= 75:
            return "High"

        if probability >= 40:
            return "Medium"

        return "Low"


_predictor = None


def get_predictor():
    """Return a lazily initialized predictor instance."""

    global _predictor

    if _predictor is None:
        _predictor = PhishingPredictor()

    return _predictor


def predict_url(url):
    """Convenience function for URL prediction."""

    predictor = get_predictor()

    return predictor.predict(url)


if __name__ == "__main__":
    test_url = "https://example.com/login"

    result = predict_url(test_url)

    print("Prediction Result")
    print("-" * 40)
    print(f"URL: {test_url}")
    print(
        f"Prediction: "
        f"{result['prediction']}"
    )
    print(
        f"Confidence: "
        f"{result['confidence']}%"
    )
    print(
        f"Risk: "
        f"{result['risk']}"
    )
    print(
        f"Model: "
        f"{result['model']}"
    )