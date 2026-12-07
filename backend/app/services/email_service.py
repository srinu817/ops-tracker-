import html
import json
import logging
import os
import base64
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.core.config import load_backend_env


logger = logging.getLogger(__name__)
BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"
BREVO_TIMEOUT_SECONDS = 15


class EmailServiceNotConfigured(RuntimeError):
    pass


class EmailDeliveryError(RuntimeError):
    pass


def send_email_message(
    to: str,
    subject: str,
    body: str,
    message_id: str | None = None,
    attachments: list[dict] | None = None,
) -> None:
    load_backend_env()
    api_key = os.getenv("BREVO_API_KEY")
    sender_email = os.getenv("BREVO_FROM_EMAIL")
    sender_name = os.getenv("BREVO_FROM_NAME")

    required_settings = {
        "BREVO_API_KEY": api_key,
        "BREVO_FROM_EMAIL": sender_email,
        "BREVO_FROM_NAME": sender_name,
    }
    missing_settings = [
        name
        for name, value in required_settings.items()
        if value is None or not value.strip()
    ]
    if missing_settings:
        raise EmailServiceNotConfigured(
            "Email delivery is not configured. Missing Brevo settings: "
            + ", ".join(missing_settings)
            + ". Set them in the Render API service environment or "
            "backend/.env for local development."
        )

    payload = {
        "sender": {
            "name": sender_name.strip(),
            "email": sender_email.strip(),
        },
        "to": [{"email": to}],
        "subject": subject,
        "textContent": body,
        "htmlContent": html.escape(body).replace("\n", "<br>\n"),
    }
    if message_id:
        payload["headers"] = {"X-Opstrack-Message-Id": message_id}
    if attachments:
        payload["attachment"] = [
            {
                "name": item["filename"],
                "content": base64.b64encode(item["content"]).decode("ascii"),
            }
            for item in attachments
        ]

    request = Request(
        BREVO_API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json",
            "api-key": api_key.strip(),
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=BREVO_TIMEOUT_SECONDS):
            pass
    except HTTPError as error:
        logger.error(
            "Brevo API delivery failed (status=%s, error_type=%s).",
            error.code,
            type(error).__name__,
        )
        raise EmailDeliveryError(
            "Email delivery failed. Check the Brevo API key, sender verification, "
            "and provider status."
        ) from error
    except (HTTPException, OSError, URLError) as error:
        reason = getattr(error, "reason", None)
        error_type = type(reason).__name__ if reason is not None else type(error).__name__
        logger.error("Brevo API delivery failed (error_type=%s).", error_type)
        raise EmailDeliveryError(
            "Email delivery failed. Check the Brevo API connection and provider status."
        ) from error
