"""Safely add the optional extended deadline to existing SQLite databases."""
import sqlite3

connection = sqlite3.connect("./opstrack.db")
try:
    cursor = connection.cursor()
    columns = {row[1] for row in cursor.execute("PRAGMA table_info(records)")}
    if "extended_due_date" not in columns:
        cursor.execute("ALTER TABLE records ADD COLUMN extended_due_date DATE")
        print("Added records.extended_due_date")
    else:
        print("records.extended_due_date already exists")
    connection.commit()
finally:
    connection.close()
