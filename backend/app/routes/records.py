
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.record import Record
from app.models.follow_up import FollowUp
from app.models.user import User
from app.schemas.record import RecordCreate, RecordUpdate, RecordResponse
from app.schemas.common import RECORD_STATUSES, RECORD_SUBTYPES
from app.core.dependencies import get_current_user
from app.services.audit_service import log_activity
from app.services.notification_service import (
    notify_workspace_users,
    reschedule_record_reminders,
)

router = APIRouter(prefix="/api/records", tags=["Records"])


def get_module_name(record_type: str) -> str:
    record_type = (record_type or "Task").strip().lower()

    module_names = {
        "task": "Tasks",
        "patch": "Patches",
        "issue": "Issues",
    }

    return module_names.get(record_type, "Tasks")


def record_to_dict(record):
    creator = record._sa_instance_state.session.get(User, record.owner_id)
    updater = record._sa_instance_state.session.get(User, record.updated_by) if record.updated_by else None
    return {
        "id": record.id,
        "title": record.title,
        "description": record.description,
        "type": record.type,
        "sub_type": record.sub_type,
        "state": record.state,
        "department": record.department,
        "status": record.status,
        "priority": record.priority,
        "start_date": str(record.start_date) if record.start_date else None,
        "due_date": str(record.due_date) if record.due_date else None,
        "due_time": record.due_time.isoformat() if record.due_time else None,
        "reminder_frequency": record.reminder_frequency,
        "reminder_enabled": bool(record.reminder_enabled),
        "extended_due_date": str(record.extended_due_date) if record.extended_due_date else None,
        "assigned_to": record.assigned_to,
        "team": record.team,
        "contact_person": record.contact_person,
        "contact_email": record.contact_email,
        "next_action": record.next_action,
        "owner_id": record.owner_id,
        "created_by": record.owner_id,
        "created_by_name": creator.full_name if creator else "Unknown",
        "updated_by": record.updated_by,
        "updated_by_name": updater.full_name if updater else None,
        "created_at": str(record.created_at) if record.created_at else None,
        "updated_at": str(record.updated_at) if record.updated_at else None,
    }


# CREATE RECORD
@router.post("/", response_model=RecordResponse, status_code=status.HTTP_201_CREATED)
def create_record(
    request: RecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if request.type == "Issue" and not request.department:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Department is required for Issues.",
        )

    new_record = Record(
        title=request.title,
        description=request.description,
        type=request.type,
        sub_type=request.sub_type,
        state=request.state.value if request.state else None,
        department=request.department if request.type == "Issue" else None,
        status=request.status,
        priority=request.priority,
        start_date=request.start_date,
        due_date=request.due_date,
        due_time=request.due_time,
        reminder_frequency=request.reminder_frequency,
        reminder_enabled=request.reminder_enabled,
        extended_due_date=request.extended_due_date,
        assigned_to=request.assigned_to,
        team=request.team,
        contact_person=request.contact_person,
        contact_email=request.contact_email,
        next_action=request.next_action,
        owner_id=current_user.id,
    )

    try:
        db.add(new_record)
        db.flush()

        log_activity(
            db=db,
            user=current_user,
            action="CREATE",
            module=get_module_name(new_record.type),
            entity_id=new_record.id,
            entity_name=new_record.title,
            new_data=record_to_dict(new_record),
        )
        notify_workspace_users(
            db,
            record_id=new_record.id,
            title="Record created",
            message=f'{current_user.full_name} created "{new_record.title}".',
            notification_type="record_created",
        )

        db.commit()
        db.refresh(new_record)

        return record_to_dict(new_record)

    except Exception:
        db.rollback()
        raise


# GET ALL SHARED WORKSPACE RECORDS
@router.get("/", response_model=list[RecordResponse])
def get_records(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return [record_to_dict(record) for record in db.query(Record).order_by(Record.id.desc()).all()]


# GET SINGLE RECORD
@router.get("/{record_id}", response_model=RecordResponse)
def get_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = (
        db.query(Record)
        .filter(Record.id == record_id)
        .first()
    )

    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    return record_to_dict(record)


# UPDATE RECORD
@router.put("/{record_id}", response_model=RecordResponse)
def update_record(
    record_id: int,
    request: RecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = (
        db.query(Record)
        .filter(Record.id == record_id)
        .first()
    )

    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    try:
        old_data = record_to_dict(record)

        update_data = request.model_dump(exclude_unset=True)
        if update_data.get("state") is not None:
            update_data["state"] = update_data["state"].value
        if (
            "status" in update_data
            and update_data["status"] not in RECORD_STATUSES
            and update_data["status"] != record.status
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Choose a supported status. Existing historical statuses may be kept unchanged.",
            )
        if (
            "sub_type" in update_data
            and update_data["sub_type"] is not None
            and update_data["sub_type"] not in RECORD_SUBTYPES
            and update_data["sub_type"] != record.sub_type
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Choose a supported subtype. Existing historical subtypes may be kept unchanged.",
            )

        target_type = update_data.get("type", record.type)
        target_department = update_data.get("department", record.department)
        if target_type == "Issue":
            if (
                (record.type != "Issue" or "department" in update_data)
                and not target_department
            ):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Department is required for Issues.",
                )
        else:
            update_data["department"] = None

        reminder_fields_changed = any(
            field in update_data
            for field in ("due_date", "due_time", "reminder_frequency", "reminder_enabled", "status")
        )

        for field, value in update_data.items():
            setattr(record, field, value)
        record.updated_by = current_user.id
        if reminder_fields_changed:
            reschedule_record_reminders(db, record)

        db.flush()

        new_data = record_to_dict(record)
        notify_workspace_users(
            db,
            record_id=record.id,
            title="Record updated",
            message=f'{current_user.full_name} updated "{record.title}".',
            notification_type="record_updated",
        )

        log_activity(
            db=db,
            user=current_user,
            action="UPDATE",
            module=get_module_name(record.type),
            entity_id=record.id,
            entity_name=record.title,
            old_data=old_data,
            new_data=new_data,
        )

        db.commit()
        db.refresh(record)

        return record_to_dict(record)

    except Exception:
        db.rollback()
        raise


# DELETE RECORD
@router.delete("/{record_id}")
def delete_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = (
        db.query(Record)
        .filter(
            Record.id == record_id,
            Record.owner_id == current_user.id
        )
        .first()
    )

    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    try:
        old_data = record_to_dict(record)

        log_activity(
            db=db,
            user=current_user,
            action="DELETE",
            module=get_module_name(record.type),
            entity_id=record.id,
            entity_name=record.title,
            old_data=old_data,
        )

        # Explicitly remove dependent follow-ups.  This also protects existing
        # SQLite databases created before foreign-key enforcement was enabled.
        db.query(FollowUp).filter(FollowUp.record_id == record.id).delete(synchronize_session=False)
        db.delete(record)
        db.commit()

        return {"message": "Record deleted successfully"}

    except Exception:
        db.rollback()
        raise
