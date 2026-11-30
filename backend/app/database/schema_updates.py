"""Idempotent compatibility updates for existing SQLite development databases."""
from sqlalchemy import text


def apply_sqlite_compatibility_updates(engine) -> None:
    if engine.dialect.name != "sqlite":
        return

    required_columns = {
        "records": {"updated_by": "INTEGER", "extended_due_date": "DATE"},
        "follow_ups": {"updated_by": "INTEGER"},
        "email_logs": {"updated_by": "INTEGER"},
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
