"""Optional SMTP delivery endpoint for OpsTrack.

Configure the SMTP_* environment variables on the machine that runs the API.
Never commit an app password or a .env file containing credentials.
"""
import os
import smtplib
from datetime import date, datetime
from email.message import EmailMessage

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.config import load_backend_env
from app.models.user import User
from app.database.connection import get_db
from app.models.email_log import EmailLog
from app.models.record import Record
from app.services.audit_service import log_activity

router = APIRouter(prefix="/api/emails", tags=["Emails"])

# Load backend/.env once when the email route is imported. Environment values
# already provided by the host still take precedence.
load_backend_env()


class SendEmailRequest(BaseModel):
    to: EmailStr
    subject: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=10000)
    record_id: int | None = None


class EmailBase(BaseModel):
    record_id: int | None = None
    recipient: EmailStr
    subject: str = Field(min_length=1, max_length=200)
    body: str | None = Field(default=None, max_length=10000)
    direction: str = Field(default="Outgoing", max_length=20)
    status: str = Field(default="Draft", max_length=20)
    email_date: date | None = None


class EmailCreate(EmailBase):
    pass


class EmailUpdate(BaseModel):
    record_id: int | None = None
    recipient: EmailStr | None = None
    subject: str | None = Field(default=None, min_length=1, max_length=200)
    body: str | None = Field(default=None, max_length=10000)
    direction: str | None = Field(default=None, max_length=20)
    status: str | None = Field(default=None, max_length=20)
    email_date: date | None = None


class EmailResponse(EmailBase):
    id: int
    owner_id: int
    created_by: int
    created_by_name: str
    updated_by: int | None = None
    updated_by_name: str | None = None
    created_at: datetime
    updated_at: datetime | None = None
    model_config = ConfigDict(from_attributes=True)


def ensure_record_access(record_id: int | None, db: Session, user: User):
    if record_id is not None and not db.query(Record).filter(Record.id == record_id, Record.owner_id == user.id).first():
        raise HTTPException(status_code=404, detail="Related record not found")


def email_to_dict(item: EmailLog, db: Session):
    creator = db.get(User, item.owner_id)
    updater = db.get(User, item.updated_by) if item.updated_by else None
    return {"id": item.id, "record_id": item.record_id, "owner_id": item.owner_id, "created_by": item.owner_id, "created_by_name": creator.full_name if creator else "Unknown", "updated_by": item.updated_by, "updated_by_name": updater.full_name if updater else None, "recipient": item.recipient, "subject": item.subject, "body": item.body, "direction": item.direction, "status": item.status, "email_date": item.email_date, "created_at": item.created_at, "updated_at": item.updated_at}


@router.get("/", response_model=list[EmailResponse])
def list_emails(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return [email_to_dict(item, db) for item in db.query(EmailLog).order_by(EmailLog.id.desc()).all()]


@router.post("/", response_model=EmailResponse, status_code=status.HTTP_201_CREATED)
def create_email(payload: EmailCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ensure_record_access(payload.record_id, db, current_user)
    item = EmailLog(**payload.model_dump(), owner_id=current_user.id)
    try:
        db.add(item); db.flush(); log_activity(db, current_user, "CREATE", "Emails", item.id, item.subject, new_data=payload.model_dump()); db.commit(); db.refresh(item)
        return email_to_dict(item, db)
    except Exception:
        db.rollback(); raise


@router.put("/{email_id}", response_model=EmailResponse)
def update_email(email_id: int, payload: EmailUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    item = db.query(EmailLog).filter(EmailLog.id == email_id, EmailLog.owner_id == current_user.id).first()
    if not item: raise HTTPException(status_code=404, detail="Email entry not found")
    changes = payload.model_dump(exclude_unset=True)
    if "record_id" in changes: ensure_record_access(changes["record_id"], db, current_user)
    try:
        for key, value in changes.items(): setattr(item, key, value)
        item.updated_by = current_user.id
        db.commit(); db.refresh(item); return email_to_dict(item, db)
    except Exception:
        db.rollback(); raise


@router.delete("/{email_id}")
def delete_email(email_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    item = db.query(EmailLog).filter(EmailLog.id == email_id, EmailLog.owner_id == current_user.id).first()
    if not item: raise HTTPException(status_code=404, detail="Email entry not found")
    try:
        log_activity(db, current_user, "DELETE", "Emails", item.id, item.subject); db.delete(item); db.commit(); return {"message": "Email entry deleted successfully"}
    except Exception:
        db.rollback(); raise


@router.post("/send", response_model=EmailResponse, status_code=status.HTTP_201_CREATED)
def send_email(payload: SendEmailRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ensure_record_access(payload.record_id, db, current_user)
    host = os.getenv("SMTP_HOST")
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    sender = os.getenv("SMTP_FROM", username or "")
    port = int(os.getenv("SMTP_PORT", "587"))

    if not all([host, username, password, sender]):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email delivery is not configured. Set SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, and SMTP_FROM on the API host.",
        )

    message = EmailMessage()
    message["From"] = sender
    message["To"] = str(payload.to)
    message["Subject"] = payload.subject
    message.set_content(payload.body)

    try:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            server.login(username, password)
            server.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Email delivery failed. Check the SMTP configuration.") from error

    item = EmailLog(record_id=payload.record_id, owner_id=current_user.id, recipient=str(payload.to), subject=payload.subject, body=payload.body, direction="Outgoing", status="Sent", email_date=date.today())
    try:
        db.add(item); db.flush(); log_activity(db, current_user, "CREATE", "Emails", item.id, item.subject, new_data={"status": "Sent", "record_id": item.record_id}); db.commit(); db.refresh(item)
        return email_to_dict(item, db)
    except Exception:
        db.rollback(); raise
