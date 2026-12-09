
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

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.models.notification import Notification
from app.models.notification_preference import NotificationPreference
from app.models.push_delivery import PushDelivery
from app.models.push_subscription import PushSubscription
from app.models.user import User
from app.schemas.notification import NotificationBulkDelete, NotificationResponse
from app.schemas.notification_preferences import (
    NotificationPreferencesResponse,
    NotificationPreferencesUpdate,
    PushSubscriptionDelete,
    PushSubscriptionRequest,
)
from app.services.notification_service import NOTIFICATION_PREFERENCE_DEFAULTS
from app.core.vapid import (
    VapidConfigurationError,
    get_vapid_diagnostics,
    get_vapid_settings,
    get_vapid_status,
)
from app.services.push_service import deliver_pending_pushes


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


def _require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "Admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )
    return current_user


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
    try:
        settings = get_vapid_settings()
    except VapidConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error
    return {"public_key": settings.public_key}


@router.get("/push/status")
def get_push_status(
    current_user: User = Depends(get_current_user),
):
    status_result = get_vapid_status()
    return {"configured": status_result["configured"]}


@router.get("/push/diagnostics")
def get_push_diagnostics(
    admin: User = Depends(_require_admin),
):
    diagnostics = get_vapid_diagnostics()
    return {
        "configured": not diagnostics,
        "diagnostics": diagnostics,
    }


@router.get("/push/subscriptions")
def get_push_subscriptions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subscriptions = (
        db.query(PushSubscription)
        .filter(PushSubscription.user_id == current_user.id)
        .order_by(PushSubscription.created_at.desc())
        .all()
    )
    return [
        {
            "id": item.id,
            "is_active": item.is_active,
            "created_at": item.created_at,
        }
        for item in subscriptions
    ]


@router.post("/push/subscriptions", status_code=status.HTTP_201_CREATED)
def register_push_subscription(
    payload: PushSubscriptionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        get_vapid_settings()
    except VapidConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error

    endpoint = str(payload.endpoint)
    if payload.endpoint.scheme != "https":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Push subscription endpoints must use HTTPS.",
        )
    subscription = (
        db.query(PushSubscription)
        .filter(PushSubscription.endpoint == endpoint)
        .first()
    )
    try:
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
            if subscription.user_id != current_user.id:
                (
                    db.query(PushDelivery)
                    .filter(
                        PushDelivery.subscription_id == subscription.id,
                        PushDelivery.provider_accepted_at.is_(None),
                        PushDelivery.failed_at.is_(None),
                    )
                    .update(
                        {
                            "failed_at": datetime.now(timezone.utc),
                            "last_error": "Push subscription ownership changed.",
                        },
                        synchronize_session=False,
                    )
                )
                subscription.user_id = current_user.id
            subscription.p256dh = payload.keys.p256dh
            subscription.auth = payload.keys.auth
            subscription.is_active = True
        db.commit()
    except IntegrityError:
        db.rollback()
        subscription = (
            db.query(PushSubscription)
            .filter(PushSubscription.endpoint == endpoint)
            .first()
        )
        if subscription is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Browser push subscription could not be registered.",
            ) from None
        if subscription.user_id != current_user.id:
            (
                db.query(PushDelivery)
                .filter(
                    PushDelivery.subscription_id == subscription.id,
                    PushDelivery.provider_accepted_at.is_(None),
                    PushDelivery.failed_at.is_(None),
                )
                .update(
                    {
                        "failed_at": datetime.now(timezone.utc),
                        "last_error": "Push subscription ownership changed.",
                    },
                    synchronize_session=False,
                )
            )
            subscription.user_id = current_user.id
        subscription.p256dh = payload.keys.p256dh
        subscription.auth = payload.keys.auth
        subscription.is_active = True
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Browser push subscription could not be registered.",
            ) from None
    return {"message": "Browser push subscription registered."}


@router.post("/push/test")
def send_test_push(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        get_vapid_settings()
    except VapidConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error

    preferences = _preferences_response(db, current_user.id)
    if not preferences["browser_push"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Enable browser push notifications before sending a test.",
        )

    subscriptions = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == current_user.id,
            PushSubscription.is_active.is_(True),
        )
        .all()
    )
    if not subscriptions:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No active browser subscriptions found for this account.",
        )

    notification = Notification(
        user_id=current_user.id,
        title="OpsTrack test notification",
        message="Browser push is connected to this device.",
        notification_type="push_test",
        record_id=None,
        in_app_enabled=True,
    )
    db.add(notification)
    db.flush()
    for subscription in subscriptions:
        db.add(
            PushDelivery(
                notification_id=notification.id,
                subscription_id=subscription.id,
            )
        )
    notification_id = notification.id
    db.commit()

    delivery_result = deliver_pending_pushes(db, {notification_id})
    failed_count = db.query(PushDelivery).filter(
        PushDelivery.notification_id == notification_id,
        PushDelivery.failed_at.isnot(None),
    ).count()
    pending_count = db.query(PushDelivery).filter(
        PushDelivery.notification_id == notification_id,
        PushDelivery.provider_accepted_at.is_(None),
        PushDelivery.failed_at.is_(None),
    ).count()
    return {
        "message": "Push requests were processed; provider acceptance does not confirm display.",
        "notification_created": True,
        "push_attempted": delivery_result["attempted"],
        "provider_accepted": delivery_result["provider_accepted"],
        "push_failed": failed_count,
        "push_pending": pending_count,
        "displayed": None,
    }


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


@router.delete("/bulk")
def delete_selected_notifications(
    payload: NotificationBulkDelete,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notification_ids = set(payload.notification_ids)
    owned_notifications = db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.id.in_(notification_ids),
    )
    if owned_notifications.count() != len(notification_ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more notifications were not found.",
        )

    deleted_count = owned_notifications.delete(synchronize_session=False)
    db.commit()
    return {"deleted_count": deleted_count}


@router.delete("/all")
def delete_all_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    deleted_count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {"deleted_count": deleted_count}


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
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
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )

    db.delete(notification)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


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
            Notification.in_app_enabled.is_(True),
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
