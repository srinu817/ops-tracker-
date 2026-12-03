import logging
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.core.config import load_backend_env


logger = logging.getLogger(__name__)
SMTP_TIMEOUT_SECONDS = 15


class EmailServiceNotConfigured(RuntimeError):
    pass


class EmailDeliveryError(RuntimeError):
    pass


def send_email_message(
    to: str,
    subject: str,
    body: str,
    message_id: str | None = None,
) -> None:
    load_backend_env()
    host = os.getenv("SMTP_HOST")
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    sender_email = os.getenv("SMTP_FROM_EMAIL")
    sender_name = os.getenv("SMTP_FROM_NAME")
    port_value = os.getenv("SMTP_PORT")
    use_tls_value = os.getenv("SMTP_USE_TLS")

    required_settings = {
        "SMTP_HOST": host,
        "SMTP_PORT": port_value,
        "SMTP_USERNAME": username,
        "SMTP_PASSWORD": password,
        "SMTP_FROM_EMAIL": sender_email,
        "SMTP_FROM_NAME": sender_name,
        "SMTP_USE_TLS": use_tls_value,
    }
    missing_settings = [
        name
        for name, value in required_settings.items()
        if value is None or not value.strip()
    ]
    if missing_settings:
        raise EmailServiceNotConfigured(
            "Email delivery is not configured. Missing SMTP settings: "
            + ", ".join(missing_settings)
            + ". Set them in the Render API service environment or in "
            "backend/.env for local development."
        )

    try:
        port = int(port_value)
    except ValueError as error:
        raise EmailServiceNotConfigured(
            "SMTP_PORT must be a valid port number."
        ) from error
    if not 1 <= port <= 65535:
        raise EmailServiceNotConfigured("SMTP_PORT must be between 1 and 65535.")

    if use_tls_value.strip().lower() != "true":
        raise EmailServiceNotConfigured(
            "SMTP_USE_TLS must be true. SMTP delivery requires STARTTLS."
        )

    message = EmailMessage()
    message["From"] = formataddr((sender_name, sender_email), charset="utf-8")
    message["To"] = to
    message["Subject"] = subject
    if message_id:
        message["Message-ID"] = message_id
    message.set_content(body)

    try:
        with smtplib.SMTP(host, port, timeout=SMTP_TIMEOUT_SECONDS) as server:
            server.ehlo()
            server.starttls(context=ssl.create_default_context())
            server.ehlo()
            server.login(username, password)
            server.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        logger.error(
            "SMTP delivery failed (host=%s, port=%s, error_type=%s).",
            host,
            port,
            type(error).__name__,
        )
        raise EmailDeliveryError(
            "Email delivery failed. Check the SMTP configuration and provider status."
        ) from error
