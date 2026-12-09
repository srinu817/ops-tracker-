import os
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi import HTTPException

from app.core.security import (
    create_password_reset_token,
    is_valid_password_reset_token,
)
from app.routes.auth import (
    ForgotPasswordRequest,
    ResetPasswordRequest,
    forgot_password,
    reset_password,
)


class PasswordResetTests(unittest.TestCase):
    def test_forgot_password_emails_reset_link_to_existing_user(self):
        user = SimpleNamespace(
            id=12,
            email="worker@example.com",
            hashed_password="existing-password-hash",
        )
        db = MagicMock()
        db.query.return_value.filter.return_value.first.return_value = user

        with patch.dict(
            os.environ,
            {"FRONTEND_BASE_URL": "https://opstrack.example.com"},
        ), patch("app.routes.auth.send_email_message") as send_email:
            response = forgot_password(
                ForgotPasswordRequest(email="worker@example.com"),
                db,
            )

        self.assertIn("If an account exists", response["message"])
        send_email.assert_called_once()
        self.assertEqual(send_email.call_args.kwargs["to"], user.email)
        body = send_email.call_args.kwargs["body"]
        self.assertIn("https://opstrack.example.com/reset-password?token=", body)
        self.assertIn("within 30 minutes", body)

    def test_forgot_password_does_not_send_email_for_unknown_user(self):
        db = MagicMock()
        db.query.return_value.filter.return_value.first.return_value = None

        with patch("app.routes.auth.send_email_message") as send_email:
            response = forgot_password(
                ForgotPasswordRequest(email="missing@example.com"),
                db,
            )

        self.assertIn("If an account exists", response["message"])
        send_email.assert_not_called()

    def test_reset_password_changes_password_and_invalidates_token(self):
        user = SimpleNamespace(
            id=12,
            hashed_password="existing-password-hash",
        )
        token = create_password_reset_token(user.id, user.hashed_password)
        db = MagicMock()
        db.get.return_value = user

        with patch("app.routes.auth.hash_password", return_value="new-password-hash"):
            response = reset_password(
                ResetPasswordRequest(token=token, password="a-strong-password"),
                db,
            )

        self.assertEqual(response["message"], "Password updated successfully.")
        self.assertEqual(user.hashed_password, "new-password-hash")
        db.commit.assert_called_once()
        self.assertFalse(
            is_valid_password_reset_token(token, user.id, user.hashed_password)
        )

    def test_reset_password_rejects_invalid_token(self):
        db = MagicMock()

        with self.assertRaises(HTTPException) as raised:
            reset_password(
                ResetPasswordRequest(token="invalid", password="a-strong-password"),
                db,
            )

        self.assertEqual(raised.exception.status_code, 400)
        db.commit.assert_not_called()


if __name__ == "__main__":
    unittest.main()
