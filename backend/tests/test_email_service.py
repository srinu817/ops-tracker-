import json
import os
import unittest
from http.client import HTTPException
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError

from app.services.email_service import (
    BREVO_API_URL,
    EmailDeliveryError,
    EmailServiceNotConfigured,
    send_email_message,
)


class EmailServiceTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(
            os.environ,
            {
                "BREVO_API_KEY": "test-api-key",
                "BREVO_FROM_EMAIL": "ops@example.com",
                "BREVO_FROM_NAME": "OpsTrack",
            },
        )
        self.environment.start()
        self.addCleanup(self.environment.stop)

    @patch("app.services.email_service.load_backend_env")
    @patch("app.services.email_service.urlopen")
    def test_sends_plain_text_and_escaped_html_through_brevo(
        self, urlopen, _load_backend_env
    ):
        response = MagicMock()
        response.__enter__.return_value = response
        urlopen.return_value = response

        send_email_message(
            to="recipient@example.com",
            subject="Follow-up",
            body="Hello <recipient>\nPlease reply.",
            message_id="<test-message@opstrack.local>",
        )

        request = urlopen.call_args.args[0]
        payload = json.loads(request.data)
        self.assertEqual(request.full_url, BREVO_API_URL)
        self.assertEqual(request.get_method(), "POST")
        self.assertEqual(request.get_header("Api-key"), "test-api-key")
        self.assertEqual(payload["to"], [{"email": "recipient@example.com"}])
        self.assertEqual(payload["textContent"], "Hello <recipient>\nPlease reply.")
        self.assertEqual(
            payload["htmlContent"],
            "Hello &lt;recipient&gt;<br>\nPlease reply.",
        )
        self.assertEqual(
            payload["headers"]["X-Opstrack-Message-Id"],
            "<test-message@opstrack.local>",
        )
        self.assertNotIn("test-api-key", request.data.decode("utf-8"))
        urlopen.assert_called_once()
        self.assertEqual(urlopen.call_args.kwargs["timeout"], 15)

    @patch("app.services.email_service.load_backend_env")
    def test_missing_api_key_reports_configuration_error(self, _load_backend_env):
        with patch.dict(os.environ, {"BREVO_API_KEY": ""}):
            with self.assertRaisesRegex(
                EmailServiceNotConfigured,
                "BREVO_API_KEY",
            ):
                send_email_message(
                    to="recipient@example.com",
                    subject="Follow-up",
                    body="Please reply.",
                )

    @patch("app.services.email_service.load_backend_env")
    @patch("app.services.email_service.urlopen")
    def test_brevo_http_failure_becomes_delivery_error(
        self, urlopen, _load_backend_env
    ):
        urlopen.side_effect = HTTPError(
            BREVO_API_URL,
            401,
            "Unauthorized",
            hdrs=None,
            fp=None,
        )

        with self.assertRaises(EmailDeliveryError):
            send_email_message(
                to="recipient@example.com",
                subject="Follow-up",
                body="Please reply.",
            )

    @patch("app.services.email_service.load_backend_env")
    @patch("app.services.email_service.urlopen")
    def test_connection_failure_becomes_delivery_error(
        self, urlopen, _load_backend_env
    ):
        urlopen.side_effect = HTTPException("connection failed")

        with self.assertRaises(EmailDeliveryError):
            send_email_message(
                to="recipient@example.com",
                subject="Follow-up",
                body="Please reply.",
            )


if __name__ == "__main__":
    unittest.main()
