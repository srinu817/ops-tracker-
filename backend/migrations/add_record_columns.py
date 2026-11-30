
import sqlite3

DB_PATH = "./opstrack.db"

NEW_COLUMNS = {
    "type": "VARCHAR(50) DEFAULT 'Task'",
    "assigned_to": "VARCHAR(150)",
    "team": "VARCHAR(150)",
    "contact_person": "VARCHAR(150)",
    "contact_email": "VARCHAR(255)",
    "next_action": "TEXT",
}

conn = sqlite3.connect(DB_PATH)

try:
    cursor = conn.cursor()

    existing_columns = {
        row[1]
        for row in cursor.execute("PRAGMA table_info(records)").fetchall()
    }

    for column_name, column_definition in NEW_COLUMNS.items():
        if column_name not in existing_columns:
            cursor.execute(
                f"ALTER TABLE records ADD COLUMN {column_name} {column_definition}"
            )
            print(f"Added column: {column_name}")
        else:
            print(f"Already exists: {column_name}")

    conn.commit()
    print("\nRecord migration completed.")

except Exception as error:
    conn.rollback()
    print("Migration failed:", error)

finally:
    conn.close()
