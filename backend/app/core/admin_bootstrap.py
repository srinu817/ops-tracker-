
import os
import logging

from app.database.connection import SessionLocal
from app.models.user import User
from app.core.security import hash_password

logger = logging.getLogger(__name__)


def create_initial_admin():
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    name = os.getenv("ADMIN_NAME", "OpsTrack Admin").strip()
    password = os.getenv("ADMIN_PASSWORD", "")

    if not email or not password:
        logger.warning("Admin bootstrap skipped: credentials not configured.")
        return

    db = SessionLocal()

    try:
        existing = db.query(User).filter(User.email == email).first()

        if existing:
            logger.info("Configured admin account already exists.")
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

        logger.info("Initial admin account created.")

    except Exception:
        db.rollback()
        logger.exception("Initial admin creation failed.")
        raise

    finally:
        db.close()
