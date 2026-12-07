"""Idempotent compatibility updates for existing SQLite development databases."""
from sqlalchemy import text


def apply_sqlite_compatibility_updates(engine) -> None:
    if engine.dialect.name != "sqlite":
        return

    required_columns = {
        "records": {
            "updated_by": "INTEGER",
            "state": "VARCHAR(100)",
            "extended_due_date": "DATE",
            "due_time": "TIME",
            "reminder_frequency": "VARCHAR(20)",
            "reminder_enabled": "BOOLEAN NOT NULL DEFAULT 1",
            "reminder_at": "DATETIME",
            "reminder_offset_minutes": "INTEGER",
            "scheduled_timezone": "VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata'",
        },
        "follow_ups": {"updated_by": "INTEGER"},
        "email_logs": {"updated_by": "INTEGER"},
        "notifications": {
            "reminder_delivery_id": "INTEGER",
            "in_app_enabled": "BOOLEAN NOT NULL DEFAULT 1",
        },
        "reminder_deliveries": {
            "email_recipient": "VARCHAR(255)",
            "email_attempted_at": "DATETIME",
            "email_sent_at": "DATETIME",
            "email_error": "TEXT",
        },
    }

    with engine.begin() as connection:
        tables = {row[0] for row in connection.execute(text("SELECT name FROM sqlite_master WHERE type='table'"))}
        for table, columns in required_columns.items():
            if table not in tables:
                continue
            existing = {row[1] for row in connection.execute(text(f"PRAGMA table_info({table})"))}
            for column, column_type in columns.items():
                if column not in existing:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {column_type}"))

        if "notifications" in tables:
            connection.execute(text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_reminder_notification_user "
                "ON notifications (reminder_delivery_id, user_id)"
            ))
