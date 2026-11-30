
from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.record import Record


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
