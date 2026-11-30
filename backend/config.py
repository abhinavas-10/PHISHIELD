import os
from pathlib import Path

from dotenv import load_dotenv


# Load environment variables from .env if it exists.
load_dotenv()

# Absolute path of the backend directory.
BASE_DIR = Path(__file__).resolve().parent


class Config:
    """Base configuration for the Flask application."""

    # Flask settings
    SECRET_KEY = os.getenv("SECRET_KEY")
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = os.getenv("SESSION_COOKIE_SAMESITE", "Lax")
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "true").lower() == "true"
    PHISHIELD_ADMIN_TOKEN = os.getenv("PHISHIELD_ADMIN_TOKEN", "")
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True

    # SQLite database
    DATABASE_PATH = BASE_DIR / "database.db"
    SQLALCHEMY_DATABASE_URI = (
        f"sqlite:///{DATABASE_PATH.as_posix()}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"hide_parameters": True}

    # Frontend URL
    FRONTEND_URL = os.getenv(
        "FRONTEND_URL",
        "http://localhost:5173",
    )
    CORS_SUPPORTS_CREDENTIALS = True

    # Machine-learning model
    MODEL_DIR = BASE_DIR / "trained_model"
    MODEL_PATH = MODEL_DIR / "model.pkl"

    # API settings
    MAX_URL_LENGTH = 2048

    # Upload/request limits
    MAX_CONTENT_LENGTH = 16 * 1024


class DevelopmentConfig(Config):
    """Development configuration."""

    DEBUG = True
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "false").lower() == "true"


class ProductionConfig(Config):
    """Production configuration."""

    DEBUG = False


class TestingConfig(Config):
    """Testing configuration."""

    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SECRET_KEY = "test-secret-only"
    SESSION_COOKIE_SECURE = False
    RATELIMIT_STORAGE_URI = "memory://"


def get_config():
    """
    Return the configuration class based on APP_ENV.

    Supported values:
        development
        production
        testing
    """
    environment = os.getenv("APP_ENV", "production").lower()

    configurations = {
        "development": DevelopmentConfig,
        "production": ProductionConfig,
        "testing": TestingConfig,
    }

    if environment not in configurations:
        raise ValueError("APP_ENV must be development, production, or testing.")
    return configurations[environment]
