import os
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
DEVELOPMENT_CORS_ORIGIN_REGEX = r"^https?://(localhost|127\.0\.0\.1):517[0-9]$"


def get_cors_settings() -> tuple[list[str], str | None]:
    configured_origins = os.getenv("CORS_ORIGINS", "").strip()
    if not configured_origins:
        if os.getenv("APP_ENV", "development").strip().lower() == "production":
            raise ValueError(
                "CORS_ORIGINS must be configured when APP_ENV is production."
            )
        return DEFAULT_CORS_ORIGINS, DEVELOPMENT_CORS_ORIGIN_REGEX

    origins = []
    for configured_origin in configured_origins.split(","):
        origin = configured_origin.strip().rstrip("/")
        if not origin:
            continue

        try:
            parsed_origin = urlsplit(origin)
            parsed_origin.port
        except ValueError:
            raise ValueError(
                "CORS_ORIGINS must contain valid http or https origins."
            ) from None

        if (
            parsed_origin.scheme not in ("http", "https")
            or not parsed_origin.hostname
            or any(character.isspace() for character in origin)
            or parsed_origin.username is not None
            or parsed_origin.password is not None
            or parsed_origin.path
            or parsed_origin.query
            or parsed_origin.fragment
        ):
            raise ValueError(
                "CORS_ORIGINS must contain origins without paths, credentials, "
                "queries, or fragments."
            )

        host = parsed_origin.hostname
        if ":" in host:
            host = f"[{host}]"
        port = parsed_origin.port
        if port is not None and not (
            (parsed_origin.scheme == "http" and port == 80)
            or (parsed_origin.scheme == "https" and port == 443)
        ):
            host = f"{host}:{port}"
        normalized_origin = f"{parsed_origin.scheme}://{host}"
        if normalized_origin not in origins:
            origins.append(normalized_origin)

    if not origins:
        raise ValueError("CORS_ORIGINS must contain at least one origin.")

    return origins, None


def get_ai_provider() -> str:
    return os.getenv("AI_PROVIDER", "gemini").strip().lower() or "gemini"


def get_gemini_api_key() -> str | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    return api_key or None


def get_gemini_model() -> str:
    return (
        os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        or "gemini-3.5-flash-lite"
    )
