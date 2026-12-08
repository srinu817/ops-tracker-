
import logging
from datetime import datetime, timedelta, time
from datetime import timezone as datetime_timezone
from zoneinfo import ZoneInfo

from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.notification_preference import NotificationPreference
from app.models.push_delivery import PushDelivery
from app.models.push_subscription import PushSubscription
from app.models.record import Record
from app.models.reminder_delivery import ReminderDelivery
from app.models.user import User
from app.services.email_service import (
    EmailDeliveryError,
    EmailServiceNotConfigured,
    send_email_message,
)


logger = logging.getLogger(__name__)
APPLICATION_TZ = ZoneInfo("Asia/Kolkata")
EMAIL_RETRY_DELAY = timedelta(minutes=5)
REMINDER_HOURS = {
    "1": 1,
    "3": 3,
    "6": 6,
    "12": 12,
    "24": 24,
}
NOTIFICATION_PREFERENCE_DEFAULTS = {
    "record_created": True,
    "record_updated": True,
    "scheduled_reminders": True,
    "assignment_notifications": True,
    "browser_push": False,
    "in_app": True,
}


def _utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime_timezone.utc)
    return dt.astimezone(datetime_timezone.utc)


def reschedule_record_reminders(db: Session, record: Record) -> None:
    """Remove only undelivered reminders so edits take effect immediately."""
    db.query(ReminderDelivery).filter(
        ReminderDelivery.record_id == record.id,
        ReminderDelivery.delivered_at.is_(None),
    ).delete(synchronize_session=False)


def _preferences_for_user(db: Session, user_id: int) -> dict[str, bool]:
    preferences = db.get(NotificationPreference, user_id)
    if preferences is None:
        return NOTIFICATION_PREFERENCE_DEFAULTS.copy()
    return {
        key: bool(getattr(preferences, key))
        for key in NOTIFICATION_PREFERENCE_DEFAULTS
    }


def _create_user_notification(
    db: Session,
    *,
    user_id: int,
    record_id: int,
    title: str,
    message: str,
    notification_type: str,
    preference_category: str,
    reminder_delivery_id: int | None = None,
) -> Notification | None:
    preferences = _preferences_for_user(db, user_id)
    if not preferences[preference_category]:
        return None

    if reminder_delivery_id is not None:
        existing = (
            db.query(Notification)
            .filter(
                Notification.reminder_delivery_id == reminder_delivery_id,
                Notification.user_id == user_id,
            )
            .first()
        )
        if existing:
            return existing

    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        notification_type=notification_type,
        record_id=str(record_id),
        reminder_delivery_id=reminder_delivery_id,
        is_read=False,
        in_app_enabled=preferences["in_app"],
    )
    db.add(notification)
    db.flush()

    if preferences["browser_push"]:
        subscriptions = (
            db.query(PushSubscription)
            .filter(
                PushSubscription.user_id == user_id,
                PushSubscription.is_active.is_(True),
            )
            .all()
        )
        for subscription in subscriptions:
            db.add(
                PushDelivery(
                    notification_id=notification.id,
                    subscription_id=subscription.id,
                    next_attempt_at=datetime.now(datetime_timezone.utc),
                )
            )
    return notification


def create_account_notification(
    db: Session,
    *,
    user: User,
    actor: User,
    title: str,
    message: str,
    notification_type: str,
) -> Notification | None:
    if user.id == actor.id:
        return None

    notification = Notification(
        user_id=user.id,
        title=title,
        message=message,
        notification_type=notification_type,
        record_id=None,
        is_read=False,
        in_app_enabled=True,
    )
    db.add(notification)
    db.flush()

    if _preferences_for_user(db, user.id)["browser_push"]:
        subscriptions = (
            db.query(PushSubscription)
            .filter(
                PushSubscription.user_id == user.id,
                PushSubscription.is_active.is_(True),
            )
            .all()
        )
        for subscription in subscriptions:
            db.add(
                PushDelivery(
                    notification_id=notification.id,
                    subscription_id=subscription.id,
                    next_attempt_at=datetime.now(datetime_timezone.utc),
                )
            )
    return notification


def _resolve_assignee(db: Session, assigned_to: str | None) -> User | None:
    identifier = (assigned_to or "").strip().casefold()
    if not identifier:
        return None

    by_email = (
        db.query(User)
        .filter(User.is_active.is_(True), func.lower(User.email) == identifier)
        .first()
    )
    if by_email:
        return by_email

    matches = (
        db.query(User)
        .filter(
            User.is_active.is_(True),
            func.lower(func.trim(User.full_name)) == identifier,
        )
        .limit(2)
        .all()
    )
    return matches[0] if len(matches) == 1 else None


def notify_record_created(db: Session, record: Record, actor: User) -> None:
    _create_user_notification(
        db,
        user_id=actor.id,
        record_id=record.id,
        title="Record created",
        message=f'{actor.full_name} created "{record.title}".',
        notification_type="record_created",
        preference_category="record_created",
    )
    assignee = _resolve_assignee(db, record.assigned_to)
    if assignee and assignee.id != actor.id:
        _create_user_notification(
            db,
            user_id=assignee.id,
            record_id=record.id,
            title="Record assigned to you",
            message=f'{actor.full_name} assigned you "{record.title}".',
            notification_type="assignment",
            preference_category="assignment_notifications",
        )


def notify_record_updated(
    db: Session,
    record: Record,
    actor: User,
    *,
    previous_assigned_to: str | None,
    change_summary: str,
) -> None:
    recipients = {record.owner_id}
    previous_assignee = _resolve_assignee(db, previous_assigned_to)
    current_assignee = _resolve_assignee(db, record.assigned_to)
    if previous_assignee:
        recipients.add(previous_assignee.id)
    if current_assignee:
        recipients.add(current_assignee.id)

    for user_id in recipients:
        _create_user_notification(
            db,
            user_id=user_id,
            record_id=record.id,
            title="Record updated",
            message=f'{actor.full_name} updated "{record.title}". {change_summary}'.strip(),
            notification_type="record_updated",
            preference_category="record_updated",
        )

    previous_assignee_id = previous_assignee.id if previous_assignee else None
    current_assignee_id = current_assignee.id if current_assignee else None
    if current_assignee and current_assignee_id != previous_assignee_id:
        _create_user_notification(
            db,
            user_id=current_assignee.id,
            record_id=record.id,
            title="Record assigned to you",
            message=f'{actor.full_name} assigned you "{record.title}".',
            notification_type="assignment",
            preference_category="assignment_notifications",
        )


def _ensure_reminder_notifications(
    db: Session,
    record: Record,
    delivery: ReminderDelivery,
) -> None:
    zone = ZoneInfo(record.scheduled_timezone or "Asia/Kolkata")
    event_time = datetime.combine(
        record.due_date,
        record.due_time or time(hour=0, minute=0),
        tzinfo=zone,
    )
    local_event = event_time.astimezone(APPLICATION_TZ)
    title = f"Reminder: {record.title}"
    message = (
        f"{record.title} ({record.type}) is scheduled for "
        f"{local_event.strftime('%d %B %Y at %I:%M %p %Z')}."
    )
    existing_user_ids = {
        row[0]
        for row in db.query(Notification.user_id)
        .filter(Notification.reminder_delivery_id == delivery.id)
        .all()
    }

    owner_notification = (
        db.get(Notification, delivery.notification_id)
        if delivery.notification_id is not None
        else None
    )
    if (
        owner_notification
        and owner_notification.reminder_delivery_id is None
        and owner_notification.user_id not in existing_user_ids
    ):
        owner_notification.reminder_delivery_id = delivery.id
        existing_user_ids.add(owner_notification.user_id)

    recipient_ids = {record.owner_id}
    assignee = _resolve_assignee(db, record.assigned_to)
    if assignee:
        recipient_ids.add(assignee.id)

    owner_notification = None
    for user_id in recipient_ids:
        if user_id in existing_user_ids:
            if user_id == record.owner_id:
                owner_notification = (
                    db.query(Notification)
                    .filter(
                        Notification.reminder_delivery_id == delivery.id,
                        Notification.user_id == user_id,
                    )
                    .first()
                )
            continue
        notification = _create_user_notification(
            db,
            user_id=user_id,
            record_id=record.id,
            title=title,
            message=message,
            notification_type="reminder",
            preference_category="scheduled_reminders",
            reminder_delivery_id=delivery.id,
        )
        if user_id == record.owner_id and notification is not None:
            owner_notification = notification

    if delivery.notification_id is None and owner_notification is not None:
        delivery.notification_id = owner_notification.id


def _send_reminder_email(
    db: Session,
    delivery: ReminderDelivery,
    record: Record,
    reminder_scheduled: datetime,
    now_utc: datetime,
) -> None:
    if delivery.email_sent_at is not None:
        return
    retry_cutoff = now_utc - EMAIL_RETRY_DELAY
    if (
        delivery.email_attempted_at is not None
        and _utc(delivery.email_attempted_at) > retry_cutoff
    ):
        return

    owner = db.get(User, record.owner_id)
    if not owner or not owner.email:
        delivery.email_error = "The record owner's email address is unavailable."
        delivery.email_attempted_at = now_utc
        db.commit()
        logger.error(
            "Reminder email skipped: owner email is unavailable (record_id=%s).",
            record.id,
        )
        return

    preferences = _preferences_for_user(db, owner.id)
    if not preferences["scheduled_reminders"]:
        delivery.email_sent_at = now_utc
        delivery.email_error = None
        db.commit()
        return

    delivery.email_recipient = owner.email
    delivery.email_attempted_at = now_utc
    delivery.email_error = None
    db.commit()

    zone = ZoneInfo(record.scheduled_timezone or "Asia/Kolkata")
    local_due = datetime.combine(
        record.due_date,
        record.due_time or time(hour=0, minute=0),
        tzinfo=zone,
    )
    subject = f"OpsTrack reminder: {record.title} is scheduled"
    body = (
        f"Hello {owner.full_name},\n\n"
        f"This is a reminder for the following OpsTrack record.\n\n"
        f"Title: {record.title}\n"
        f"Type: {record.type}\n"
        f"Scheduled: {local_due.strftime('%d %B %Y at %I:%M %p %Z')}\n"
        f"Record reference: #{record.id}\n\n"
        "Please sign in to OpsTrack to review the record."
    )
    message_id = (
        f"<opstrack-reminder-{record.id}-"
        f"{reminder_scheduled.strftime('%Y%m%dT%H%M%SZ')}@opstrack.local>"
    )
    try:
        send_email_message(
            to=owner.email,
            subject=subject,
            body=body,
            message_id=message_id,
        )
    except (EmailServiceNotConfigured, EmailDeliveryError) as error:
        delivery.email_error = str(error)
        db.commit()
        logger.error(
            "Reminder email delivery failed (record_id=%s, scheduled_at=%s): %s",
            record.id,
            reminder_scheduled.isoformat(),
            error,
        )
    else:
        delivery.email_sent_at = datetime.now(datetime_timezone.utc)
        delivery.email_error = None
        db.commit()


def process_due_reminders(db: Session) -> int:
    """Deliver persisted one-time schedules and legacy repeat reminders."""
    now_utc = datetime.now(datetime_timezone.utc)
    created_count = 0

    records = db.query(Record).filter(
        Record.due_date.isnot(None),
        Record.reminder_enabled.is_(True),
    ).all()

    for record in records:
        status = (record.status or "").strip().lower()
        if status in {"completed", "closed", "cancelled"}:
            continue

        if record.reminder_at is not None:
            scheduled = _utc(record.reminder_at)
            if scheduled > now_utc:
                continue
            delivery = (
                db.query(ReminderDelivery)
                .filter(
                    ReminderDelivery.record_id == record.id,
                    ReminderDelivery.scheduled_at == scheduled,
                )
                .with_for_update(skip_locked=True)
                .first()
            )
            try:
                if delivery is None:
                    delivery = ReminderDelivery(
                        record_id=record.id,
                        scheduled_at=scheduled,
                    )
                    db.add(delivery)
                    db.flush()
                if delivery.delivered_at is None:
                    _ensure_reminder_notifications(db, record, delivery)
                    delivery.delivered_at = now_utc
                    db.commit()
                    created_count += 1
            except IntegrityError:
                db.rollback()
                continue

            email_delivery = (
                db.query(ReminderDelivery)
                .filter(
                    ReminderDelivery.record_id == record.id,
                    ReminderDelivery.scheduled_at == scheduled,
                    ReminderDelivery.delivered_at.isnot(None),
                    ReminderDelivery.email_sent_at.is_(None),
                )
                .with_for_update(skip_locked=True)
                .first()
            )
            if email_delivery is not None:
                _send_reminder_email(
                    db,
                    email_delivery,
                    record,
                    scheduled,
                    now_utc,
                )
            continue

        frequency = REMINDER_HOURS.get(str(record.reminder_frequency or "").strip())
        if not frequency:
            continue

        reminder_time = record.due_time or time(hour=0, minute=0)
        zone = ZoneInfo(record.scheduled_timezone or "Asia/Kolkata")
        local_due = datetime.combine(record.due_date, reminder_time, tzinfo=zone)
        first_due = _utc(local_due)

        if first_due > now_utc:
            continue

        # Process the latest elapsed interval instead of replaying every missed reminder.
        interval = timedelta(hours=frequency)
        elapsed_intervals = (now_utc - first_due) // interval
        scheduled = first_due + interval * elapsed_intervals
        while scheduled <= now_utc:
            delivery = (
                db.query(ReminderDelivery)
                .filter(
                    ReminderDelivery.record_id == record.id,
                    ReminderDelivery.scheduled_at == scheduled,
                )
                .with_for_update(skip_locked=True)
                .first()
            )

            if delivery is None:
                delivery = ReminderDelivery(
                    record_id=record.id,
                    scheduled_at=scheduled,
                    delivered_at=now_utc,
                )
                db.add(delivery)
                created_delivery = True
            else:
                created_delivery = False

            try:
                if created_delivery:
                    db.flush()
                _ensure_reminder_notifications(db, record, delivery)
                db.commit()
                if created_delivery:
                    created_count += 1
            except IntegrityError:
                db.rollback()
                delivery = (
                    db.query(ReminderDelivery)
                    .filter(
                        ReminderDelivery.record_id == record.id,
                        ReminderDelivery.scheduled_at == scheduled,
                    )
                    .with_for_update(skip_locked=True)
                    .first()
                )
                if delivery is None:
                    raise
                _ensure_reminder_notifications(db, record, delivery)
                db.commit()

            retry_cutoff = now_utc - EMAIL_RETRY_DELAY
            email_delivery = (
                db.query(ReminderDelivery)
                .filter(
                    ReminderDelivery.record_id == record.id,
                    ReminderDelivery.delivered_at.isnot(None),
                    ReminderDelivery.email_sent_at.is_(None),
                    or_(
                        ReminderDelivery.email_attempted_at.is_(None),
                        ReminderDelivery.email_attempted_at <= retry_cutoff,
                    ),
                )
                .order_by(ReminderDelivery.scheduled_at.asc())
                .with_for_update(skip_locked=True)
                .first()
            )
            if email_delivery is not None:
                _send_reminder_email(
                    db,
                    email_delivery,
                    record,
                    email_delivery.scheduled_at,
                    now_utc,
                )

            scheduled += interval

    return created_count
