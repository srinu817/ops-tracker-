
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.record import Record
from app.models.follow_up import FollowUp
from app.models.user import User
from app.schemas.record import RecordCreate, RecordUpdate, RecordResponse
from app.core.dependencies import get_current_user
from app.services.audit_service import log_activity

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
        "status": record.status,
        "priority": record.priority,
        "start_date": str(record.start_date) if record.start_date else None,
        "due_date": str(record.due_date) if record.due_date else None,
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
    new_record = Record(
        title=request.title,
        description=request.description,
        type=request.type,
        sub_type=request.sub_type,
        status=request.status,
        priority=request.priority,
        start_date=request.start_date,
        due_date=request.due_date,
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

        update_data = request.model_dump(exclude_unset=True)

        for field, value in update_data.items():
            setattr(record, field, value)
        record.updated_by = current_user.id

        db.flush()

        new_data = record_to_dict(record)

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
