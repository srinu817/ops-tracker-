import base64
import json
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid
from pydantic import ValidationError

from app.core.vapid import (
    VapidConfigurationError,
    get_vapid_diagnostics,
    get_vapid_settings,
    get_vapid_status,
)
from app.schemas.notification_preferences import PushSubscriptionRequest
from app.services import push_service


def _key_pair():
    vapid = Vapid()
    vapid.generate_keys()
    public_key = base64.urlsafe_b64encode(
        vapid.public_key.public_bytes(
            encoding=serialization.Encoding.X962,
            format=serialization.PublicFormat.UncompressedPoint,
        )
    ).decode("ascii").rstrip("=")
    private_key = vapid.private_pem().decode("utf-8").strip().replace("\n", "\\n")
    return public_key, private_key


def _set_settings(monkeypatch, public_key, private_key, subject="mailto:admin@example.com"):
    monkeypatch.setenv("VAPID_PUBLIC_KEY", public_key)
    monkeypatch.setenv("VAPID_PRIVATE_KEY", private_key)
    monkeypatch.setenv("VAPID_SUBJECT", subject)


def test_missing_settings_have_actionable_diagnostics_without_secrets(monkeypatch):
    _set_settings(monkeypatch, "", "", "")

    status = get_vapid_status()

    assert status["configured"] is False
    assert "VAPID_PUBLIC_KEY" in status["diagnostics"][0]
    assert "VAPID_PRIVATE_KEY" in status["diagnostics"][0]
    assert "VAPID_SUBJECT" in status["diagnostics"][0]
    assert all("-----BEGIN" not in item for item in status["diagnostics"])


def test_valid_generated_pair_is_accepted_as_py_vapid_pem(monkeypatch):
    public_key, private_key = _key_pair()
    _set_settings(monkeypatch, public_key, private_key)

    settings = get_vapid_settings()
    signer = Vapid.from_pem(settings.private_key.encode("utf-8"))

    assert get_vapid_diagnostics() == []
    assert signer.public_key.public_bytes(
        encoding=serialization.Encoding.X962,
        format=serialization.PublicFormat.UncompressedPoint,
    ) == base64.urlsafe_b64decode(public_key + "=")
    assert "-----BEGIN PRIVATE KEY-----" in settings.private_key
    assert "-----BEGIN PRIVATE KEY-----" not in str(get_vapid_status())


def test_mismatched_public_and_private_keys_are_rejected(monkeypatch):
    public_key, _ = _key_pair()
    _, different_private_key = _key_pair()
    _set_settings(monkeypatch, public_key, different_private_key)

    assert any("does not match" in item for item in get_vapid_diagnostics())
    try:
        get_vapid_settings()
    except VapidConfigurationError as error:
        assert "does not match" in str(error)
    else:
        raise AssertionError("Mismatched VAPID keys must not be accepted.")


def test_push_delivery_uses_parsed_pem_signer_and_record_link(monkeypatch):
    public_key, private_key = _key_pair()
    _set_settings(monkeypatch, public_key, private_key)
    delivery = SimpleNamespace(
        delivered_at=None,
        provider_accepted_at=None,
        last_error=None,
    )
    item = {
        "delivery_id": 8,
        "subscription_id": 9,
        "endpoint": "https://push.example.test/device",
        "p256dh": "p256dh",
        "auth": "auth",
        "notification_id": 10,
        "title": "Task reminder",
        "message": "A task is due.",
        "record_id": "42",
        "attempt": 1,
    }
    db = MagicMock()
    db.get.return_value = delivery
    webpush = MagicMock()
    monkeypatch.setattr(
        push_service,
        "_claim_pending_deliveries",
        lambda *_args: [item],
    )
    monkeypatch.setattr(push_service, "webpush", webpush)

    result = push_service.deliver_pending_pushes(db, {10})

    assert result == {"attempted": 1, "provider_accepted": 1, "failed": 0}
    call = webpush.call_args.kwargs
    assert isinstance(call["vapid_private_key"], Vapid)
    payload = json.loads(call["data"])
    assert payload["url"] == "/dashboard?recordId=42"
    assert payload["recordId"] == "42"
    assert delivery.provider_accepted_at is not None
    assert delivery.delivered_at is None


def test_expired_push_endpoint_is_deactivated_and_reported_as_failed(monkeypatch):
    public_key, private_key = _key_pair()
    _set_settings(monkeypatch, public_key, private_key)
    delivery = SimpleNamespace(
        provider_accepted_at=None,
        failed_at=None,
        last_error=None,
        next_attempt_at=None,
    )
    subscription = SimpleNamespace(is_active=True)
    item = {
        "delivery_id": 8,
        "subscription_id": 9,
        "endpoint": "https://push.example.test/device",
        "p256dh": "p256dh",
        "auth": "auth",
        "notification_id": 10,
        "title": "Task reminder",
        "message": "A task is due.",
        "record_id": None,
        "attempt": 1,
    }
    db = MagicMock()
    db.get.side_effect = lambda model, _identifier: (
        delivery if model is push_service.PushDelivery else subscription
    )
    error = push_service.WebPushException("expired")
    error.response = SimpleNamespace(status_code=410)
    webpush = MagicMock(side_effect=error)
    monkeypatch.setattr(
        push_service,
        "_claim_pending_deliveries",
        lambda *_args: [item],
    )
    monkeypatch.setattr(push_service, "webpush", webpush)

    result = push_service.deliver_pending_pushes(db, {10})

    assert result == {"attempted": 1, "provider_accepted": 0, "failed": 1}
    assert subscription.is_active is False
    assert delivery.failed_at is not None
    assert "410" in delivery.last_error


def test_push_worker_does_not_retry_provider_accepted_deliveries():
    db = MagicMock()
    query = db.query.return_value
    query.filter.return_value.order_by.return_value.with_for_update.return_value.limit.return_value.all.return_value = []

    push_service._claim_pending_deliveries(
        db,
        now=datetime.now(timezone.utc),
    )

    criteria = str(query.filter.call_args.args[0])
    assert "provider_accepted_at IS NULL" in criteria
    assert "delivered_at IS NULL" not in criteria


def test_subscription_schema_requires_https_and_valid_key_sizes():
    p256dh = base64.urlsafe_b64encode(b"\x04" + bytes(64)).decode().rstrip("=")
    auth = base64.urlsafe_b64encode(bytes(16)).decode().rstrip("=")
    keys = {"p256dh": p256dh, "auth": auth}

    subscription = PushSubscriptionRequest.model_validate(
        {"endpoint": "https://push.example.test/subscription", "keys": keys}
    )
    assert subscription.endpoint.scheme == "https"

    try:
        PushSubscriptionRequest.model_validate(
            {"endpoint": "http://push.example.test/subscription", "keys": keys}
        )
    except ValidationError:
        pass
    else:
        raise AssertionError("Non-HTTPS push endpoints must be rejected.")
