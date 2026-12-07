"""Generate one VAPID key pair for manual configuration.

The script prints the key pair once and never writes or replaces a file.
Keep the private key out of source control and frontend configuration.
"""

import argparse
import base64
import os
import sys

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.core.config import load_backend_env


PLACEHOLDER_PREFIXES = ("your-", "replace-", "change-me")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate a VAPID P-256 key pair.")
    parser.add_argument(
        "--subject",
        default="mailto:admin@example.com",
        help="VAPID contact URI (mailto: or HTTPS URL).",
    )
    args = parser.parse_args()

    load_backend_env()
    existing_values = (
        os.getenv("VAPID_PUBLIC_KEY", "").strip(),
        os.getenv("VAPID_PRIVATE_KEY", "").strip(),
    )
    if any(
        value and not value.lower().startswith(PLACEHOLDER_PREFIXES)
        for value in existing_values
    ):
        parser.error(
            "VAPID keys are already configured. Refusing to generate a replacement; "
            "remove/rotate keys only through an intentional deployment procedure."
        )

    vapid = Vapid()
    vapid.generate_keys()
    raw_public_key = vapid.public_key.public_bytes(
        encoding=serialization.Encoding.X962,
        format=serialization.PublicFormat.UncompressedPoint,
    )
    public_key = base64.urlsafe_b64encode(raw_public_key).decode("ascii").rstrip("=")
    private_key = vapid.private_pem().decode("utf-8").strip().replace("\n", "\\n")

    print("Copy these values into the backend environment only:")
    print(f"VAPID_PUBLIC_KEY={public_key}")
    print(f'VAPID_PRIVATE_KEY="{private_key}"')
    print(f"VAPID_SUBJECT={args.subject}")
    print("Never place VAPID_PRIVATE_KEY in Vite/VITE_* environment variables.")


if __name__ == "__main__":
    main()
