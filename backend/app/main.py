
from contextlib import asynccontextmanager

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


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables that do not already exist.
    # Existing tables are NOT automatically migrated.
    Base.metadata.create_all(bind=engine)
    apply_sqlite_compatibility_updates(engine)

    yield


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
