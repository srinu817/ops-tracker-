
from contextlib import asynccontextmanager
import logging
import threading
import time
from pathlib import Path

from alembic import command as alembic_command
from alembic.config import Config as AlembicConfig
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware

from app.database.connection import Base, engine
from app.database.schema_updates import apply_sqlite_compatibility_updates
from app.core.config import get_cors_origins

# Models - import all models before create_all
from app.models.user import User
from app.models.record import Record
from app.models.notification import Notification
from app.models.audit_log import AuditLog
from app.models.contact import Contact
from app.models.follow_up import FollowUp
from app.models.email_log import EmailLog
from app.models.reminder_delivery import ReminderDelivery

# Routes
from app.routes.auth import router as auth_router
from app.routes.records import router as records_router
from app.routes.email import router as email_router
from app.routes.notifications import router as notifications_router
from app.routes.audit_logs import router as audit_logs_router
from app.routes.contacts import router as contacts_router
from app.routes.follow_ups import router as follow_ups_router

# Authentication
from app.core.dependencies import get_current_user
from app.schemas.auth import UserResponse
from app.database.connection import SessionLocal
from app.services.notification_service import process_due_reminders


logger = logging.getLogger(__name__)


def run_database_migrations() -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    migration_config = AlembicConfig(str(backend_dir / "alembic.ini"))
    migration_config.set_main_option(
        "script_location",
        str(backend_dir / "migrations"),
    )
    migration_config.set_main_option(
        "sqlalchemy.url",
        engine.url.render_as_string(hide_password=False).replace("%", "%%"),
    )

    logger.info("Applying database migrations.")
    alembic_command.upgrade(migration_config, "head")
    logger.info("Database migrations are up to date.")


def run_reminder_worker(stop_event: threading.Event) -> None:
    while not stop_event.wait(10):
        db = SessionLocal()
        try:
            process_due_reminders(db)
        except Exception as exc:
            logger.exception("Reminder worker failed: %s", exc)
        finally:
            db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create missing tables, then upgrade existing schemas.
    Base.metadata.create_all(bind=engine)
    apply_sqlite_compatibility_updates(engine)
    run_database_migrations()

    stop_event = threading.Event()
    worker = threading.Thread(
        target=run_reminder_worker,
        args=(stop_event,),
        name="opstrack-reminder-worker",
        daemon=True,
    )
    worker.start()

    try:
        yield
    finally:
        stop_event.set()


app = FastAPI(
    title="OpsTrack API",
    description="Backend API for OpsTrack",
    version="1.0.0",
    lifespan=lifespan,
)


# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register Routers
app.include_router(auth_router)
app.include_router(records_router)
app.include_router(email_router)
app.include_router(notifications_router)
app.include_router(audit_logs_router)
app.include_router(contacts_router)
app.include_router(follow_ups_router)


@app.get("/")
def home():
    return {"message": "OpsTrack API is running"}


@app.get("/api/auth/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user
