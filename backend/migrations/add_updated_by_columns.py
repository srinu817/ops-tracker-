"""Safely add last-editor columns to existing SQLite OpsTrack databases."""
import sqlite3

DB_PATH = "./opstrack.db"
TABLES = ("records", "follow_ups", "email_logs")

connection = sqlite3.connect(DB_PATH)
try:
    cursor = connection.cursor()
    for table in TABLES:
        columns = {row[1] for row in cursor.execute(f"PRAGMA table_info({table})")}
        if table not in {row[0] for row in cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")}:
            print(f"Skipped {table}: table does not exist yet")
        elif "updated_by" not in columns:
            cursor.execute(f"ALTER TABLE {table} ADD COLUMN updated_by INTEGER")
            print(f"Added {table}.updated_by")
        else:
            print(f"{table}.updated_by already exists")
    connection.commit()
finally:
    connection.close()
