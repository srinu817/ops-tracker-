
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
from app.models.notification_preference import NotificationPreference
from app.models.push_subscription import PushSubscription
from app.models.user import User
from app.schemas.notification import NotificationResponse
from app.schemas.notification_preferences import (
    NotificationPreferencesResponse,
    NotificationPreferencesUpdate,
    PushSubscriptionDelete,
    PushSubscriptionRequest,
)
from app.services.notification_service import NOTIFICATION_PREFERENCE_DEFAULTS
from app.services.push_service import get_vapid_public_key


router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
)


def _preferences_response(db: Session, user_id: int) -> dict[str, bool]:
    preferences = db.get(NotificationPreference, user_id)
    if preferences is None:
        return NOTIFICATION_PREFERENCE_DEFAULTS.copy()
    return {
        key: bool(getattr(preferences, key))
        for key in NOTIFICATION_PREFERENCE_DEFAULTS
    }


@router.get(
    "/preferences",
    response_model=NotificationPreferencesResponse,
)
def get_notification_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _preferences_response(db, current_user.id)


@router.put(
    "/preferences",
    response_model=NotificationPreferencesResponse,
)
def update_notification_preferences(
    payload: NotificationPreferencesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    preferences = db.get(NotificationPreference, current_user.id)
    if preferences is None:
        preferences = NotificationPreference(user_id=current_user.id)
        db.add(preferences)

    for key, value in payload.model_dump().items():
        setattr(preferences, key, value)

    (
        db.query(PushSubscription)
        .filter(PushSubscription.user_id == current_user.id)
        .update(
            {"is_active": payload.browser_push},
            synchronize_session=False,
        )
    )

    db.commit()
    db.refresh(preferences)
    return _preferences_response(db, current_user.id)


@router.get("/push/public-key")
def get_push_public_key(
    current_user: User = Depends(get_current_user),
):
    public_key = get_vapid_public_key()
    if not public_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Browser push is not configured on the API service.",
        )
    return {"public_key": public_key}


@router.post("/push/subscriptions", status_code=status.HTTP_201_CREATED)
def register_push_subscription(
    payload: PushSubscriptionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not get_vapid_public_key():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Browser push is not configured on the API service.",
        )

    endpoint = str(payload.endpoint)
    subscription = (
        db.query(PushSubscription)
        .filter(PushSubscription.endpoint == endpoint)
        .first()
    )
    if subscription is not None and subscription.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This browser subscription is linked to another account. Unsubscribe it before switching accounts.",
        )
    if subscription is None:
        subscription = PushSubscription(
            user_id=current_user.id,
            endpoint=endpoint,
            p256dh=payload.keys.p256dh,
            auth=payload.keys.auth,
            is_active=True,
        )
        db.add(subscription)
    else:
        subscription.p256dh = payload.keys.p256dh
        subscription.auth = payload.keys.auth
        subscription.is_active = True

    db.commit()
    return {"message": "Browser push subscription registered."}


@router.delete("/push/subscriptions")
def remove_push_subscription(
    payload: PushSubscriptionDelete,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subscription = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.endpoint == str(payload.endpoint),
            PushSubscription.user_id == current_user.id,
        )
        .first()
    )
    if subscription is not None:
        subscription.is_active = False
        db.commit()
    return {"message": "Browser push subscription removed."}


# Get all notifications for the logged-in user
@router.get("/", response_model=list[NotificationResponse])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    preferences = _preferences_response(db, current_user.id)
    if not preferences["in_app"]:
        return []
    return (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.in_app_enabled.is_(True),
        )
        .order_by(Notification.created_at.desc())
        .all()
    )


# Get unread notification count
@router.get("/unread-count")
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    preferences = _preferences_response(db, current_user.id)
    if not preferences["in_app"]:
        return {"unread_count": 0}
    count = (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
            Notification.in_app_enabled.is_(True),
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
