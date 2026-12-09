import hmac
import jwt

from datetime import datetime, timedelta, timezone
from pwdlib import PasswordHash

from app.core.config import get_secret_key

password_hash = PasswordHash.recommended()

SECRET_KEY = get_secret_key()

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
PASSWORD_RESET_TOKEN_EXPIRE_MINUTES = 30


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    return password_hash.verify(
        plain_password,
        hashed_password
    )


def create_access_token(user_id: int) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "exp": expires_at
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )


def create_password_reset_token(user_id: int, hashed_password: str) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=PASSWORD_RESET_TOKEN_EXPIRE_MINUTES
    )
    password_version = hmac.digest(
        SECRET_KEY.encode("utf-8"),
        hashed_password.encode("utf-8"),
        "sha256",
    ).hex()
    payload = {
        "sub": str(user_id),
        "purpose": "password_reset",
        "pwdv": password_version,
        "exp": expires_at,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def is_valid_password_reset_token(
    token: str,
    user_id: int,
    hashed_password: str,
) -> bool:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        token_user_id = int(payload["sub"])
        password_version = payload["pwdv"]
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
        return False

    expected_password_version = hmac.digest(
        SECRET_KEY.encode("utf-8"),
        hashed_password.encode("utf-8"),
        "sha256",
    ).hex()
    return (
        payload.get("purpose") == "password_reset"
        and token_user_id == user_id
        and isinstance(password_version, str)
        and hmac.compare_digest(password_version, expected_password_version)
    )
