"""Small backend-only environment loader.

It intentionally does not overwrite real environment variables supplied by the
host, deployment platform, or terminal session.
"""
import os
import secrets
from pathlib import Path


_LOCAL_DEVELOPMENT_SECRET = secrets.token_urlsafe(32)


def load_backend_env() -> None:
    env_file = Path(__file__).resolve().parents[2] / ".env"
    if not env_file.is_file():
        return

    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if key:
            os.environ.setdefault(key, value.strip().strip('"').strip("'"))


load_backend_env()


def get_database_url() -> str | None:
    """Return a SQLAlchemy-compatible database URL from the environment."""
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        return None

    database_url = database_url.strip()
    if database_url.startswith("postgres://"):
        return f"postgresql+psycopg://{database_url[len('postgres://'):]}"
    if database_url.startswith("postgresql://"):
        return f"postgresql+psycopg://{database_url[len('postgresql://'):]}"
    return database_url


def get_cors_origins() -> list[str]:
    origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    return [origin.strip().rstrip("/") for origin in origins.split(",") if origin.strip()]


def get_secret_key() -> str:
    secret_key = os.getenv("OPSTRACK_SECRET_KEY")
    if secret_key:
        return secret_key

    if os.getenv("ENVIRONMENT", "development").lower() in {"production", "prod"}:
        raise RuntimeError("OPSTRACK_SECRET_KEY must be configured in production.")

    return _LOCAL_DEVELOPMENT_SECRET
