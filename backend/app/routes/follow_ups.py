from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.connection import get_db
from app.models.follow_up import FollowUp
from app.models.record import Record
from app.models.user import User
from app.schemas.follow_up import FollowUpCreate, FollowUpResponse, FollowUpUpdate
from app.services.audit_service import log_activity

router = APIRouter(prefix="/api/follow-ups", tags=["Follow-ups"])


def follow_up_to_dict(item, db):
    creator = db.get(User, item.owner_id)
    updater = db.get(User, item.updated_by) if item.updated_by else None
    return {"id": item.id, "record_id": item.record_id, "owner_id": item.owner_id, "created_by": item.owner_id, "created_by_name": creator.full_name if creator else "Unknown", "updated_by": item.updated_by, "updated_by_name": updater.full_name if updater else None, "title": item.title, "due_date": item.due_date, "department": item.department, "status": item.status, "priority": item.priority, "notes": item.notes, "created_at": item.created_at, "updated_at": item.updated_at}


def ensure_record_access(record_id, db, user):
    if record_id is None:
        return
    if not db.query(Record).filter(Record.id == record_id, Record.owner_id == user.id).first():
        raise HTTPException(status_code=404, detail="Related record not found")


@router.get("/", response_model=list[FollowUpResponse])
def list_follow_ups(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return [follow_up_to_dict(item, db) for item in db.query(FollowUp).order_by(FollowUp.due_date, FollowUp.id.desc()).all()]


@router.post("/", response_model=FollowUpResponse, status_code=status.HTTP_201_CREATED)
def create_follow_up(payload: FollowUpCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if not payload.department:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Department is required for follow-ups.",
        )
    ensure_record_access(payload.record_id, db, current_user)
    item = FollowUp(**payload.model_dump(), owner_id=current_user.id)
    try:
        db.add(item); db.flush()
        log_activity(db, current_user, "CREATE", "Follow-ups", item.id, item.title, new_data=payload.model_dump())
        db.commit(); db.refresh(item)
        return follow_up_to_dict(item, db)
    except Exception:
        db.rollback(); raise


@router.put("/{follow_up_id}", response_model=FollowUpResponse)
def update_follow_up(follow_up_id: int, payload: FollowUpUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    item = db.query(FollowUp).filter(FollowUp.id == follow_up_id, FollowUp.owner_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    changes = payload.model_dump(exclude_unset=True)
    if "department" in changes and not changes["department"]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Department is required for follow-ups.",
        )
    if "record_id" in changes:
        ensure_record_access(changes["record_id"], db, current_user)
    try:
        old_data = {key: getattr(item, key) for key in changes}
        for key, value in changes.items(): setattr(item, key, value)
        item.updated_by = current_user.id
        db.flush()
        log_activity(db, current_user, "UPDATE", "Follow-ups", item.id, item.title, old_data=old_data, new_data=changes)
        db.commit(); db.refresh(item)
        return follow_up_to_dict(item, db)
    except Exception:
        db.rollback(); raise


@router.delete("/{follow_up_id}")
def delete_follow_up(follow_up_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    item = db.query(FollowUp).filter(FollowUp.id == follow_up_id, FollowUp.owner_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    try:
        log_activity(db, current_user, "DELETE", "Follow-ups", item.id, item.title)
        db.delete(item); db.commit()
        return {"message": "Follow-up deleted successfully"}
    except Exception:
        db.rollback(); raise
