
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.models.contact import Contact
from app.models.user import User
from app.models.record import Record
from app.schemas.contact import ContactCreate, ContactUpdate, ContactResponse
from app.services.audit_service import log_activity


router = APIRouter(
    prefix="/api/contacts",
    tags=["Contacts"]
)


def contact_to_dict(contact, db):
    creator = db.get(User, contact.created_by)
    updater = db.get(User, contact.updated_by) if contact.updated_by else None

    return {
        "id": contact.id,
        "name": contact.name,
        "email": contact.email,
        "team": contact.team,
        "role": contact.role,
        "created_by": contact.created_by,
        "created_by_name": creator.full_name if creator else "Unknown",
        "created_at": contact.created_at,
        "updated_by": contact.updated_by,
        "updated_by_name": updater.full_name if updater else None,
        "updated_at": contact.updated_at,
    }


def contact_audit_data(contact):
    return {
        "id": contact.id,
        "name": contact.name,
        "email": contact.email,
        "team": contact.team,
        "role": contact.role,
        "created_by": contact.created_by,
        "updated_by": contact.updated_by,
    }


# GET ALL SHARED CONTACTS
@router.get("/", response_model=list[ContactResponse])
def get_contacts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    contacts = (
        db.query(Contact)
        .order_by(Contact.id.desc())
        .all()
    )

    return [contact_to_dict(contact, db) for contact in contacts]


# GET SINGLE CONTACT
@router.get("/{contact_id}", response_model=ContactResponse)
def get_contact(
    contact_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    contact = db.query(Contact).filter(
        Contact.id == contact_id
    ).first()

    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact not found"
        )

    return contact_to_dict(contact, db)


# CREATE CONTACT
@router.post(
    "/",
    response_model=ContactResponse,
    status_code=status.HTTP_201_CREATED
)
def create_contact(
    request: ContactCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    existing_contact = (
        db.query(Contact)
        .filter(func.lower(Contact.email) == str(request.email).lower())
        .first()
    )

    if existing_contact:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A contact with this email already exists"
        )

    try:
        new_contact = Contact(
            name=request.name,
            email=str(request.email),
            team=request.team,
            role=request.role,
            created_by=current_user.id
        )

        db.add(new_contact)
        db.flush()

        log_activity(
            db=db,
            user=current_user,
            action="CREATE",
            module="Contacts",
            entity_id=new_contact.id,
            entity_name=new_contact.name,
            new_data=contact_audit_data(new_contact)
        )

        db.commit()
        db.refresh(new_contact)

        return contact_to_dict(new_contact, db)

    except Exception:
        db.rollback()
        raise


# UPDATE CONTACT
@router.put("/{contact_id}", response_model=ContactResponse)
def update_contact(
    contact_id: int,
    request: ContactUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    contact = db.query(Contact).filter(
        Contact.id == contact_id
    ).first()

    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact not found"
        )

    try:
        old_data = contact_audit_data(contact)

        update_data = request.model_dump(
            exclude_unset=True
        )

        if "email" in update_data and update_data["email"] is not None:
            update_data["email"] = str(update_data["email"])

            duplicate = (
                db.query(Contact)
                .filter(
                    func.lower(Contact.email) == update_data["email"].lower(),
                    Contact.id != contact_id
                )
                .first()
            )

            if duplicate:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Another contact already uses this email"
                )

        for field, value in update_data.items():
            setattr(contact, field, value)

        contact.updated_by = current_user.id

        db.flush()

        new_data = contact_audit_data(contact)

        log_activity(
            db=db,
            user=current_user,
            action="UPDATE",
            module="Contacts",
            entity_id=contact.id,
            entity_name=contact.name,
            old_data=old_data,
            new_data=new_data
        )

        db.commit()
        db.refresh(contact)

        return contact_to_dict(contact, db)

    except Exception:
        db.rollback()
        raise


# DELETE CONTACT
@router.delete("/{contact_id}")
def delete_contact(
    contact_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    contact = db.query(Contact).filter(
        Contact.id == contact_id
    ).first()

    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact not found"
        )

    try:
        old_data = contact_audit_data(contact)

        db.query(Record).filter(Record.contact_id == contact.id).update(
            {
                "contact_id": None,
                "contact_person": None,
                "contact_email": None,
            },
            synchronize_session=False,
        )

        log_activity(
            db=db,
            user=current_user,
            action="DELETE",
            module="Contacts",
            entity_id=contact.id,
            entity_name=contact.name,
            old_data=old_data
        )

        db.delete(contact)
        db.commit()

        return {
            "message": "Contact deleted successfully"
        }

    except Exception:
        db.rollback()
        raise
