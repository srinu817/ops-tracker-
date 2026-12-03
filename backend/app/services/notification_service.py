
import logging
from datetime import date, datetime, timedelta, time
from datetime import timezone as datetime_timezone
from zoneinfo import ZoneInfo

from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.notification import Notification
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


def notify_workspace_users(
    db: Session,
    *,
    record_id: int,
    title: str,
    message: str,
    notification_type: str,
) -> int:
    """Queue one unread workspace notification per active user."""
    existing_user_ids = {
        row[0]
        for row in db.query(Notification.user_id)
        .filter(
            Notification.record_id == str(record_id),
            Notification.notification_type == notification_type,
            Notification.is_read.is_(False),
        )
        .all()
    }
    users = db.query(User).filter(User.is_active.is_(True)).all()
    notifications = [
        Notification(
            user_id=user.id,
            title=title,
            message=message,
            notification_type=notification_type,
            record_id=str(record_id),
            is_read=False,
        )
        for user in users
        if user.id not in existing_user_ids
    ]
    db.add_all(notifications)
    db.flush()
    return len(notifications)


def _ensure_reminder_notifications(
    db: Session,
    record: Record,
    delivery: ReminderDelivery,
) -> None:
    local_scheduled = _utc(delivery.scheduled_at).astimezone(APPLICATION_TZ)
    title = f"Reminder: {record.title}"
    message = (
        f"{record.title} ({record.type}) is due "
        f"{local_scheduled.strftime('%d %B %Y at %I:%M %p %Z')}."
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

    users = db.query(User).filter(User.is_active.is_(True)).all()
    notifications = []
    for user in users:
        if user.id in existing_user_ids:
            continue
        notification = Notification(
            user_id=user.id,
            title=title,
            message=message,
            notification_type="reminder",
            record_id=str(record.id),
            reminder_delivery_id=delivery.id,
            is_read=False,
        )
        db.add(notification)
        notifications.append(notification)

    db.flush()
    if delivery.notification_id is None:
        owner_notification = next(
            (item for item in notifications if item.user_id == record.owner_id),
            None,
        )
        if owner_notification is not None:
            delivery.notification_id = owner_notification.id


def process_due_reminders(db: Session) -> int:
    """Create in-app reminders and retryable email deliveries for elapsed occurrences."""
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

        frequency = REMINDER_HOURS.get(str(record.reminder_frequency or "").strip())
        if not frequency:
            continue

        reminder_time = record.due_time or time(hour=0, minute=0)
        local_due = datetime.combine(record.due_date, reminder_time, tzinfo=APPLICATION_TZ)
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
                db.flush()
                created_delivery = True
            else:
                created_delivery = False

            try:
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
                owner = db.get(User, record.owner_id)
                email_delivery.email_recipient = owner.email if owner else None
                email_delivery.email_attempted_at = now_utc
                email_delivery.email_error = None

                if not owner or not owner.email:
                    email_delivery.email_error = "The record owner's email address is unavailable."
                    db.commit()
                    logger.error(
                        "Reminder email skipped: owner email is unavailable (record_id=%s).",
                        record.id,
                    )
                else:
                    db.commit()
                    reminder_scheduled = email_delivery.scheduled_at
                    message_id = (
                        f"<opstrack-reminder-{record.id}-"
                        f"{reminder_scheduled.strftime('%Y%m%dT%H%M%SZ')}@opstrack.local>"
                    )
                    subject = f"OpsTrack reminder: {record.title} is due"
                    body = (
                        f"Hello {owner.full_name},\n\n"
                        f"This is a reminder that the following OpsTrack record is due.\n\n"
                        f"Title: {record.title}\n"
                        f"Type: {record.type}\n"
                        f"Due: {local_due.strftime('%d %B %Y at %I:%M %p %Z')}\n"
                        f"Record reference: #{record.id}\n\n"
                        "Please sign in to OpsTrack to review the record."
                    )
                    try:
                        send_email_message(
                            to=owner.email,
                            subject=subject,
                            body=body,
                            message_id=message_id,
                        )
                    except (EmailServiceNotConfigured, EmailDeliveryError) as error:
                        email_delivery.email_error = str(error)
                        db.commit()
                        logger.error(
                            "Reminder email delivery failed (record_id=%s, scheduled_at=%s): %s",
                            record.id,
                            reminder_scheduled.isoformat(),
                            error,
                        )
                    else:
                        email_delivery.email_sent_at = datetime.now(datetime_timezone.utc)
                        email_delivery.email_error = None
                        db.commit()

            scheduled += interval

    return created_count


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notification_type: str = "reminder",
    record_id: str | None = None,
):
    """Create a notification without duplicating an unread reminder."""

    existing = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.title == title,
            Notification.record_id == record_id,
            Notification.notification_type == notification_type,
            Notification.is_read == False,
        )
        .first()
    )

    if existing:
        return None

    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        notification_type=notification_type,
        record_id=record_id,
        is_read=False,
    )

    db.add(notification)
    db.commit()
    db.refresh(notification)

    return notification


def generate_due_date_reminders(db: Session):
    """
    Generate reminders for records due tomorrow, today, or overdue.

    Uses Record.owner_id to identify the responsible user.
    """

    today = date.today()
    tomorrow = today + timedelta(days=1)

    records = db.query(Record).all()
    created_count = 0

    for record in records:

        if not record.owner_id or not record.due_date:
            continue

        status = (record.status or "").strip().lower()

        if status in ["completed", "cancelled"]:
            continue

        due_date = record.due_date

        if isinstance(due_date, datetime):
            due_date = due_date.date()

        elif isinstance(due_date, str):
            due_date = date.fromisoformat(due_date)

        if due_date == tomorrow:
            title = "Task due tomorrow"
            message = f"{record.title} is due tomorrow."

        elif due_date == today:
            title = "Task due today"
            message = f"{record.title} is due today."

        elif due_date < today:
            title = "Overdue task"
            message = f"{record.title} is overdue."

        else:
            continue

        notification = create_notification(
            db=db,
            user_id=record.owner_id,
            title=title,
            message=message,
            notification_type="due_date",
            record_id=str(record.id),
        )

        if notification is not None:
            created_count += 1

    return created_count
