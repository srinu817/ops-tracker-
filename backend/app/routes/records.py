
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.record import Record
from app.models.follow_up import FollowUp
from app.models.contact import Contact
from app.models.user import User
from app.schemas.record import RecordCreate, RecordUpdate, RecordResponse
from app.schemas.common import RECORD_STATUSES, RECORD_SUBTYPES
from app.core.dependencies import get_current_user
from app.services.audit_service import log_activity
from app.services.notification_service import (
    notify_record_created,
    notify_record_updated,
    reschedule_record_reminders,
)
from app.services.reminder_schedule import compute_reminder_schedule

router = APIRouter(prefix="/api/records", tags=["Records"])


def get_module_name(record_type: str) -> str:
    record_type = (record_type or "Task").strip().lower()

    module_names = {
        "task": "Tasks",
        "issue": "Issues",
    }

    return module_names.get(record_type, "Tasks")


def get_reminder_mode(record: Record) -> str:
    if not record.reminder_enabled:
        return "disabled"
    if record.reminder_offset_minutes is not None:
        return "offset"
    if record.reminder_at is not None:
        return "custom"
    if record.reminder_frequency:
        return "legacy"
    return "disabled"


def describe_record_changes(old_data: dict, new_data: dict) -> str:
    labels = {
        "title": "title",
        "status": "status",
        "priority": "priority",
        "due_date": "scheduled date",
        "due_time": "scheduled time",
        "assigned_to": "assignee",
        "reminder_mode": "reminder setting",
        "reminder_at": "custom reminder time",
        "reminder_offset_minutes": "reminder offset in minutes",
    }
    changes = []
    for field, label in labels.items():
        old_value = old_data.get(field)
        new_value = new_data.get(field)
        if old_value != new_value:
            changes.append(f"{label}: {old_value or '—'} → {new_value or '—'}")
    return "Changes: " + "; ".join(changes) if changes else "Record details changed."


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
        "reminder_mode": get_reminder_mode(record),
        "reminder_at": record.reminder_at,
        "reminder_offset_minutes": record.reminder_offset_minutes,
        "scheduled_timezone": record.scheduled_timezone or "Asia/Kolkata",
        "extended_due_date": str(record.extended_due_date) if record.extended_due_date else None,
        "assigned_to": record.assigned_to,
        "team": record.team,
        "contact_person": record.contact_person,
        "contact_email": record.contact_email,
        "contact_id": record.contact_id,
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

    if request.contact_id is not None:
        if db.get(Contact, request.contact_id) is None:
            raise HTTPException(status_code=404, detail="Linked contact not found")

    reminder_enabled = request.reminder_enabled
    reminder_frequency = request.reminder_frequency
    reminder_at = None
    reminder_offset_minutes = None
    if request.reminder_mode == "disabled":
        reminder_enabled = False
        reminder_frequency = None
    elif request.reminder_mode in {"offset", "custom"}:
        try:
            reminder_at, reminder_offset_minutes = compute_reminder_schedule(
                mode=request.reminder_mode,
                due_date=request.due_date,
                due_time=request.due_time,
                scheduled_timezone=request.scheduled_timezone,
                reminder_at=request.reminder_at,
                reminder_offset_minutes=request.reminder_offset_minutes,
            )
        except ValueError as error:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(error),
            ) from error
        reminder_enabled = True
        reminder_frequency = None
    elif request.reminder_mode == "legacy":
        if request.reminder_frequency not in {"1", "3", "6", "12", "24"}:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Choose a supported legacy reminder interval.",
            )
        reminder_enabled = True

    if request.status.strip().lower() in {"completed", "closed", "cancelled"}:
        reminder_enabled = False
        reminder_frequency = None
        reminder_at = None
        reminder_offset_minutes = None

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
        reminder_frequency=reminder_frequency,
        reminder_enabled=reminder_enabled,
        reminder_at=reminder_at,
        reminder_offset_minutes=reminder_offset_minutes,
        scheduled_timezone=request.scheduled_timezone,
        extended_due_date=request.extended_due_date,
        assigned_to=request.assigned_to,
        team=request.team,
        contact_person=request.contact_person,
        contact_email=request.contact_email,
        contact_id=request.contact_id,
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
        notify_record_created(db, new_record, current_user)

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
        reminder_mode = update_data.pop("reminder_mode", None)
        previous_assigned_to = record.assigned_to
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
        if "contact_id" in update_data and update_data["contact_id"] is not None:
            if db.get(Contact, update_data["contact_id"]) is None:
                raise HTTPException(status_code=404, detail="Linked contact not found")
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

        if reminder_mode == "disabled":
            update_data.update(
                reminder_enabled=False,
                reminder_frequency=None,
                reminder_at=None,
                reminder_offset_minutes=None,
            )
        elif reminder_mode == "legacy":
            legacy_frequency = update_data.get(
                "reminder_frequency",
                record.reminder_frequency,
            )
            if legacy_frequency not in {"1", "3", "6", "12", "24"}:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Choose a supported legacy reminder interval.",
                )
            update_data.update(
                reminder_enabled=True,
                reminder_frequency=legacy_frequency,
                reminder_at=None,
                reminder_offset_minutes=None,
            )
        elif reminder_mode in {"offset", "custom"}:
            due_date = update_data.get("due_date", record.due_date)
            due_time = update_data.get("due_time", record.due_time)
            scheduled_timezone = update_data.get(
                "scheduled_timezone",
                record.scheduled_timezone or "Asia/Kolkata",
            )
            try:
                reminder_at, reminder_offset_minutes = compute_reminder_schedule(
                    mode=reminder_mode,
                    due_date=due_date,
                    due_time=due_time,
                    scheduled_timezone=scheduled_timezone,
                    reminder_at=update_data.get("reminder_at"),
                    reminder_offset_minutes=update_data.get(
                        "reminder_offset_minutes"
                    ),
                )
            except ValueError as error:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=str(error),
                ) from error
            update_data.update(
                reminder_enabled=True,
                reminder_frequency=None,
                reminder_at=reminder_at,
                reminder_offset_minutes=reminder_offset_minutes,
            )
        elif update_data.get("reminder_enabled") is False:
            update_data.update(
                reminder_frequency=None,
                reminder_at=None,
                reminder_offset_minutes=None,
            )
        elif (
            record.reminder_offset_minutes is not None
            and record.reminder_enabled
            and any(field in update_data for field in ("due_date", "due_time", "scheduled_timezone"))
        ):
            try:
                reminder_at, reminder_offset_minutes = compute_reminder_schedule(
                    mode="offset",
                    due_date=update_data.get("due_date", record.due_date),
                    due_time=update_data.get("due_time", record.due_time),
                    scheduled_timezone=update_data.get(
                        "scheduled_timezone",
                        record.scheduled_timezone or "Asia/Kolkata",
                    ),
                    reminder_at=None,
                    reminder_offset_minutes=record.reminder_offset_minutes,
                )
            except ValueError as error:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=str(error),
                ) from error
            update_data["reminder_at"] = reminder_at

        if (update_data.get("status", record.status) or record.status or "").strip().lower() in {
            "completed",
            "closed",
            "cancelled",
        }:
            update_data.update(
                reminder_enabled=False,
                reminder_frequency=None,
                reminder_at=None,
                reminder_offset_minutes=None,
            )

        reminder_fields_changed = any(
            field in update_data
            for field in (
                "due_date",
                "due_time",
                "scheduled_timezone",
                "reminder_frequency",
                "reminder_enabled",
                "reminder_at",
                "reminder_offset_minutes",
                "status",
            )
        )

        for field, value in update_data.items():
            setattr(record, field, value)
        record.updated_by = current_user.id
        if reminder_fields_changed:
            reschedule_record_reminders(db, record)

        db.flush()

        new_data = record_to_dict(record)
        notify_record_updated(
            db,
            record,
            current_user,
            previous_assigned_to=previous_assigned_to,
            change_summary=describe_record_changes(old_data, new_data),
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
