"""VAPID configuration parsing and validation."""

import base64
import os
import re
from dataclasses import dataclass
from urllib.parse import urlparse

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

from app.core.config import load_backend_env


@dataclass(frozen=True)
class VapidSettings:
    public_key: str
    private_key: str
    subject: str


class VapidConfigurationError(ValueError):
    pass


def _environment_values() -> tuple[str, str, str]:
    load_backend_env()
    private_key = os.getenv("VAPID_PRIVATE_KEY", "").strip()
    if len(private_key) >= 2 and private_key[0] == private_key[-1] and private_key[0] in {"'", '"'}:
        private_key = private_key[1:-1]
    return (
        os.getenv("VAPID_PUBLIC_KEY", "").strip(),
        private_key,
        os.getenv("VAPID_SUBJECT", "").strip(),
    )


def _public_key_bytes(value: str) -> bytes:
    if not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise ValueError
    padded = value + "=" * ((4 - len(value) % 4) % 4)
    raw = base64.b64decode(padded, altchars=b"-_", validate=True)
    if len(raw) != 65 or raw[0] != 4:
        raise ValueError
    ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), raw)
    if base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=") != value:
        raise ValueError
    return raw


def _private_key_bytes(value: str):
    pem = value.replace("\\n", "\n").encode("utf-8")
    key = serialization.load_pem_private_key(pem, password=None)
    if not isinstance(key, ec.EllipticCurvePrivateKey):
        raise ValueError
    if not isinstance(key.curve, ec.SECP256R1):
        raise ValueError
    return key


def get_vapid_diagnostics() -> list[str]:
    public_key, private_key, subject = _environment_values()
    missing = [
        name
        for name, value in (
            ("VAPID_PUBLIC_KEY", public_key),
            ("VAPID_PRIVATE_KEY", private_key),
            ("VAPID_SUBJECT", subject),
        )
        if not value
    ]
    if missing:
        return [f"Missing required environment variable(s): {', '.join(missing)}."]

    issues: list[str] = []
    try:
        public_bytes = _public_key_bytes(public_key)
    except (ValueError, TypeError):
        public_bytes = None
        issues.append(
            "VAPID_PUBLIC_KEY must be unpadded URL-safe Base64 for a P-256 public key."
        )

    try:
        private = _private_key_bytes(private_key)
    except (ValueError, TypeError, OSError):
        private = None
        issues.append(
            "VAPID_PRIVATE_KEY must be an unencrypted PEM-encoded P-256 private key."
        )

    if public_bytes is not None and private is not None:
        derived_public = private.public_key().public_bytes(
            encoding=serialization.Encoding.X962,
            format=serialization.PublicFormat.UncompressedPoint,
        )
        if derived_public != public_bytes:
            issues.append("VAPID_PUBLIC_KEY does not match VAPID_PRIVATE_KEY.")

    if subject.startswith("mailto:"):
        address = subject[len("mailto:"):]
        if "@" not in address or any(character.isspace() for character in address):
            issues.append("VAPID_SUBJECT must be a valid mailto: address or HTTPS URL.")
    else:
        parsed = urlparse(subject)
        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or parsed.username
            or parsed.password
        ):
            issues.append("VAPID_SUBJECT must be a valid mailto: address or HTTPS URL.")

    return issues


def get_vapid_settings() -> VapidSettings:
    diagnostics = get_vapid_diagnostics()
    if diagnostics:
        raise VapidConfigurationError(" ".join(diagnostics))

    public_key, private_key, subject = _environment_values()
    return VapidSettings(
        public_key=public_key,
        private_key=private_key.replace("\\n", "\n"),
        subject=subject,
    )


def get_vapid_status() -> dict[str, object]:
    diagnostics = get_vapid_diagnostics()
    return {"configured": not diagnostics, "diagnostics": diagnostics}
