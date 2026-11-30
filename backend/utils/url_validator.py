from urllib.parse import urlsplit, urlunsplit
from unicodedata import category

import validators


ALLOWED_SCHEMES = {"http", "https"}


def validate_url(url):
    """Validate a URL before sending it to the ML pipeline."""

    if not isinstance(url, str):
        return False, "URL must be provided as text."

    url = url.strip()

    if not url:
        return False, "URL cannot be empty."

    if len(url) > 2048:
        return False, "URL is too long."

    if any(character.isspace() or category(character) in {"Cc", "Cf", "Cs"} for character in url):
        return False, "URL cannot contain whitespace or control characters."
    if "\\" in url:
        return False, "URL cannot contain backslashes."

    try:
        parsed = urlsplit(url)
        hostname = parsed.hostname
        port = parsed.port
    except ValueError:
        return False, "URL contains an invalid host or port."

    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        return False, "URL must start with http:// or https://."

    if not hostname:
        return False, "URL must contain a valid domain."

    if parsed.username is not None or parsed.password is not None:
        return False, "URLs with embedded credentials are not accepted."
    if port == 0 or parsed.netloc.endswith(":"):
        return False, "URL contains an invalid port."

    if not validators.url(url):
        return False, "Please enter a valid URL."

    return True, "URL is valid."


def normalize_url(url):
    """Remove unnecessary whitespace from a URL."""

    return url.strip()


def redact_url(url):
    """Drop credentials, query parameters and fragments from stored or displayed URLs."""
    try:
        parsed = urlsplit(url)
        if parsed.scheme not in ALLOWED_SCHEMES or not parsed.hostname:
            return "[invalid URL omitted]"
        return urlunsplit((parsed.scheme, parsed.netloc.rsplit("@", 1)[-1], parsed.path, "", ""))
    except ValueError:
        return "[invalid URL omitted]"
