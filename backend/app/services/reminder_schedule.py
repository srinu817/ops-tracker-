from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


def compute_reminder_schedule(
    *,
    mode: str,
    due_date: date | None,
    due_time: time | None,
    scheduled_timezone: str,
    reminder_at: datetime | None,
    reminder_offset_minutes: int | None,
) -> tuple[datetime | None, int | None]:
    if mode == "disabled":
        return None, None

    try:
        zone = ZoneInfo(scheduled_timezone)
    except (ZoneInfoNotFoundError, TypeError) as error:
        raise ValueError("Choose a valid IANA timezone.") from error

    if due_date is None or due_time is None:
        raise ValueError("A scheduled date and time are required when reminders are enabled.")

    local_event = datetime.combine(due_date, due_time)
    event_at = local_event.replace(tzinfo=zone)
    if event_at.astimezone(timezone.utc).astimezone(zone).replace(tzinfo=None) != local_event:
        raise ValueError("The scheduled time does not exist in the selected timezone.")
    if mode == "offset":
        if reminder_offset_minutes is None:
            raise ValueError("Choose a reminder offset in minutes.")
        scheduled_at = event_at - timedelta(minutes=reminder_offset_minutes)
        offset = reminder_offset_minutes
    elif mode == "custom":
        if reminder_at is None or reminder_at.tzinfo is None:
            raise ValueError("Choose a custom reminder date and time with a timezone.")
        scheduled_at = reminder_at.astimezone(timezone.utc)
        if scheduled_at >= event_at.astimezone(timezone.utc):
            raise ValueError("The reminder must be scheduled before the record date and time.")
        offset = None
    else:
        raise ValueError("Choose a supported reminder mode.")

    if scheduled_at <= datetime.now(timezone.utc):
        raise ValueError("The reminder date and time must be in the future.")

    return scheduled_at.astimezone(timezone.utc), offset
