
import os
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal
from app.models.user import User
from app.core.security import hash_password


def create_admin():
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    name = os.getenv("ADMIN_NAME", "OpsTrack Admin").strip()
    password = os.getenv("ADMIN_PASSWORD", "")

    if not email or not password:
        raise ValueError("ADMIN_EMAIL and ADMIN_PASSWORD are required")

    db: Session = SessionLocal()

    try:
        existing = db.query(User).filter(User.email == email).first()

        if existing:
            print("User already exists. No changes made.")
            return

        admin = User(
            full_name=name,
            email=email,
            hashed_password=hash_password(password),
            role="Admin",
            department="IT",
            is_active=True,
        )

        db.add(admin)
        db.commit()

        print("Admin created successfully.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
