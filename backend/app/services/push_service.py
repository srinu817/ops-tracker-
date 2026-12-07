import json
import logging
from datetime import datetime, timedelta, timezone

import requests
from pywebpush import WebPushException, webpush
from py_vapid import Vapid
from sqlalchemy.orm import Session

from app.core.vapid import get_vapid_settings, VapidConfigurationError
from app.models.notification import Notification
from app.models.push_delivery import PushDelivery
from app.models.push_subscription import PushSubscription


logger = logging.getLogger(__name__)
MAX_PUSH_ATTEMPTS = 8
PUSH_BATCH_SIZE = 25


def get_vapid_public_key() -> str | None:
    try:
        return get_vapid_settings().public_key
    except VapidConfigurationError:
        return None


def _retry_delay(attempt: int) -> timedelta:
    return timedelta(minutes=min(60, 2 ** max(0, attempt - 1)))


def _claim_pending_deliveries(
    db: Session,
    now: datetime,
    notification_ids: set[int] | None = None,
) -> list[dict]:
    query = (
        db.query(PushDelivery)
        .filter(
            PushDelivery.delivered_at.is_(None),
            PushDelivery.failed_at.is_(None),
            PushDelivery.attempts < MAX_PUSH_ATTEMPTS,
            PushDelivery.next_attempt_at <= now,
        )
    )
    if notification_ids is not None:
        if not notification_ids:
            return []
        query = query.filter(PushDelivery.notification_id.in_(notification_ids))
    deliveries = (
        query.order_by(PushDelivery.next_attempt_at.asc(), PushDelivery.id.asc())
        .with_for_update(skip_locked=True)
        .limit(PUSH_BATCH_SIZE)
        .all()
    )
    claimed = []
    for delivery in deliveries:
        subscription = db.get(PushSubscription, delivery.subscription_id)
        notification = db.get(Notification, delivery.notification_id)
        if (
            subscription is None
            or not subscription.is_active
            or notification is None
        ):
            delivery.failed_at = now
            delivery.last_error = "Push subscription or notification is unavailable."
            continue

        delivery.attempts += 1
        delivery.attempted_at = now
        delivery.next_attempt_at = now + _retry_delay(delivery.attempts)
        claimed.append(
            {
                "delivery_id": delivery.id,
                "subscription_id": subscription.id,
                "endpoint": subscription.endpoint,
                "p256dh": subscription.p256dh,
                "auth": subscription.auth,
                "notification_id": notification.id,
                "title": notification.title,
                "message": notification.message,
                "record_id": notification.record_id,
                "attempt": delivery.attempts,
            }
        )
    db.commit()
    return claimed


def deliver_pending_pushes(
    db: Session,
    notification_ids: set[int] | None = None,
) -> int:
    try:
        settings = get_vapid_settings()
    except VapidConfigurationError as error:
        logger.debug("Web Push delivery is disabled: %s", error)
        return 0

    private_key = settings.private_key
    subject = settings.subject
    vapid_signer = Vapid.from_pem(private_key.encode("utf-8"))
    now = datetime.now(timezone.utc)
    claimed = _claim_pending_deliveries(db, now, notification_ids)
    delivered = 0

    for item in claimed:
        payload = {
            "title": item["title"],
            "body": item["message"],
            "url": (
                f"/dashboard?recordId={item['record_id']}"
                if item["record_id"]
                else "/dashboard"
            ),
            "recordId": item["record_id"],
            "tag": f"opstrack-notification-{item['notification_id']}",
        }
        try:
            webpush(
                subscription_info={
                    "endpoint": item["endpoint"],
                    "keys": {
                        "p256dh": item["p256dh"],
                        "auth": item["auth"],
                    },
                },
                data=json.dumps(payload),
                vapid_private_key=vapid_signer,
                vapid_claims={"sub": subject},
                ttl=3600,
                timeout=10,
            )
        except (WebPushException, requests.RequestException, ValueError) as error:
            response = getattr(error, "response", None)
            status_code = getattr(response, "status_code", None)
            delivery = db.get(PushDelivery, item["delivery_id"])
            subscription = db.get(PushSubscription, item["subscription_id"])
            if status_code in {404, 410} and subscription is not None:
                subscription.is_active = False
                delivery.failed_at = datetime.now(timezone.utc)
            elif status_code is not None and 400 <= status_code < 500 and status_code not in {408, 425, 429}:
                delivery.failed_at = datetime.now(timezone.utc)
            elif item["attempt"] >= MAX_PUSH_ATTEMPTS:
                delivery.failed_at = datetime.now(timezone.utc)
            else:
                delivery.next_attempt_at = (
                    datetime.now(timezone.utc) + _retry_delay(item["attempt"])
                )
            delivery.last_error = (
                f"Web Push failed (status={status_code or 'unknown'}, "
                f"error_type={type(error).__name__})."
            )
            db.commit()
            logger.warning(
                "Web Push delivery failed (delivery_id=%s, status=%s, error_type=%s).",
                item["delivery_id"],
                status_code or "unknown",
                type(error).__name__,
            )
        else:
            delivery = db.get(PushDelivery, item["delivery_id"])
            delivery.delivered_at = datetime.now(timezone.utc)
            delivery.last_error = None
            db.commit()
            delivered += 1
            logger.info(
                "Web Push delivery succeeded (delivery_id=%s, subscription_id=%s).",
                item["delivery_id"],
                item["subscription_id"],
            )

    return delivered
