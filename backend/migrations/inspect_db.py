
import sqlite3

DB_PATH = "./opstrack.db"

conn = sqlite3.connect(DB_PATH)

for table in ["records", "users", "contacts", "audit_logs", "notifications"]:
    print(f"\n--- {table} ---")

    try:
        columns = conn.execute(
            f"PRAGMA table_info({table})"
        ).fetchall()

        if not columns:
            print("Table does not exist.")
        else:
            for column in columns:
                print(column)

    except sqlite3.Error as error:
        print("Error:", error)

conn.close()
