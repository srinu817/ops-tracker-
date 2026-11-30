
# from datetime import datetime, timezone

# from fastapi import APIRouter, Depends, HTTPException, status
# from sqlalchemy.orm import Session
# from app.database.connection import get_db
# # from app.database import get_db
# from app.models.notification import Notification
# from app.schemas.notification import NotificationResponse

# router = APIRouter(
#     prefix="/notifications",
#     tags=["Notifications"],
# )


# # Get all notifications for a user
# @router.get("/", response_model=list[NotificationResponse])
# def get_notifications(
#     user_id: int,
#     db: Session = Depends(get_db),
# ):
#     return (
#         db.query(Notification)
#         .filter(Notification.user_id == user_id)
#         .order_by(Notification.created_at.desc())
#         .all()
#     )


# # Get unread notification count
# @router.get("/unread-count")
# def get_unread_count(
#     user_id: int,
#     db: Session = Depends(get_db),
# ):
#     count = (
#         db.query(Notification)
#         .filter(
#             Notification.user_id == user_id,
#             Notification.is_read == False,
#         )
#         .count()
#     )

#     return {"unread_count": count}


# # Mark one notification as read
# @router.patch("/{notification_id}/read")
# def mark_notification_read(
#     notification_id: int,
#     user_id: int,
#     db: Session = Depends(get_db),
# ):
#     notification = (
#         db.query(Notification)
#         .filter(
#             Notification.id == notification_id,
#             Notification.user_id == user_id,
#         )
#         .first()
#     )

#     if not notification:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND,
#             detail="Notification not found",
#         )

#     notification.is_read = True
#     notification.read_at = datetime.now(timezone.utc)

#     db.commit()
#     db.refresh(notification)

#     return {
#         "message": "Notification marked as read",
#         "notification": notification,
#     }


# # Mark all notifications as read
# @router.patch("/read-all")
# def mark_all_notifications_read(
#     user_id: int,
#     db: Session = Depends(get_db),
# ):
#     notifications = (
#         db.query(Notification)
#         .filter(
#             Notification.user_id == user_id,
#             Notification.is_read == False,
#         )
#         .all()
#     )

#     current_time = datetime.now(timezone.utc)

#     for notification in notifications:
#         notification.is_read = True
#         notification.read_at = current_time

#     db.commit()

#     return {
#         "message": "All notifications marked as read",
#         "updated_count": len(notifications),
#     }

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.models.notification import Notification
from app.models.user import User
from app.schemas.notification import NotificationResponse


router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
)


# Get all notifications for the logged-in user
@router.get("/", response_model=list[NotificationResponse])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )


# Get unread notification count
@router.get("/unread-count")
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    count = (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
        .count()
    )

    return {"unread_count": count}


# Mark one notification as read
@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notification = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
        .first()
    )

    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    notification.is_read = True
    notification.read_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(notification)

    return {
        "message": "Notification marked as read",
        "notification": notification,
    }


# Mark all notifications as read
@router.patch("/read-all")
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notifications = (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
        .all()
    )

    current_time = datetime.now(timezone.utc)

    for notification in notifications:
        notification.is_read = True
        notification.read_at = current_time

    db.commit()

    return {
        "message": "All notifications marked as read",
        "updated_count": len(notifications),
    }
