import logging
import os
from urllib.parse import urlsplit

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    ALGORITHM,
    SECRET_KEY,
    create_access_token,
    create_password_reset_token,
    hash_password,
    is_valid_password_reset_token,
    verify_password,
)
from app.core.config import get_cors_origins
from app.database.connection import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    AuthResponse,
    UserResponse
)
from app.core.dependencies import get_current_user
from app.services.notification_service import create_account_notification
from app.services.email_service import (
    EmailDeliveryError,
    EmailServiceNotConfigured,
    send_email_message,
)


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


@router.post(
    "/signup",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED
)
def signup(
):
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Public signup is disabled. Ask an administrator to create an account.",
    )


@router.post(
    "/login",
    response_model=AuthResponse
)
def login(
    request: LoginRequest,
    db: Session = Depends(get_db)
):

    user = db.query(User).filter(
        User.email == request.email
    ).first()

    if not user or not verify_password(
        request.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )

    token = create_access_token(user.id)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }


class AdminUserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    role: str = Field(pattern="^(Admin|Manager|User)$")
    department: str | None = Field(default=None, max_length=100)
    password: str = Field(min_length=8, max_length=128)
    is_active: bool = True


class AdminUserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    email: EmailStr | None = None
    role: str | None = Field(default=None, pattern="^(Admin|Manager|User)$")
    department: str | None = Field(default=None, max_length=100)
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    department: str | None = Field(default=None, max_length=100)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=1, max_length=4096)
    password: str = Field(min_length=8, max_length=128)


def _password_reset_frontend_url(request: Request) -> str:
    request_origin = request.headers.get("origin", "").strip().rstrip("/")
    allowed_origins = get_cors_origins()
    frontend_url = (
        request_origin
        if request_origin in allowed_origins
        else os.getenv("FRONTEND_BASE_URL")
    )
    if not frontend_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Password reset email is not configured. Set FRONTEND_BASE_URL "
                "or allow the frontend origin in CORS_ORIGINS."
            ),
        )

    parsed_url = urlsplit(frontend_url.strip().rstrip("/"))
    if (
        parsed_url.scheme not in {"http", "https"}
        or not parsed_url.netloc
        or parsed_url.query
        or parsed_url.fragment
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset email is not configured with a valid FRONTEND_BASE_URL.",
        )
    return f"{parsed_url.geturl()}/reset-password"


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(
        func.lower(User.email) == str(payload.email).lower()
    ).first()
    if user is None:
        return {
            "message": "If an account exists for that address, reset instructions will be sent."
        }

    reset_token = create_password_reset_token(user.id, user.hashed_password)
    reset_url = f"{_password_reset_frontend_url(request)}?token={reset_token}"
    try:
        send_email_message(
            to=user.email,
            subject="Reset your OpsTrack password",
            body=(
                "We received a request to reset your OpsTrack password.\n\n"
                f"Use this link within 30 minutes to choose a new password:\n{reset_url}\n\n"
                "If you did not request this, you can ignore this email."
            ),
        )
    except EmailServiceNotConfigured as error:
        logger.error("Password reset email is not configured: %s", error)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset email is not configured. Contact your administrator.",
        ) from error
    except EmailDeliveryError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not send the password reset email. Please try again later.",
        ) from error

    return {
        "message": "If an account exists for that address, reset instructions will be sent."
    }


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    try:
        decoded_token = jwt.decode(
            payload.token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
        )
        user_id = int(decoded_token["sub"])
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link is invalid or has expired.",
        ) from None

    user = db.get(User, user_id)
    if user is None or not is_valid_password_reset_token(
        payload.token,
        user.id,
        user.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link is invalid or has expired.",
        )

    user.hashed_password = hash_password(payload.password)
    db.commit()
    return {"message": "Password updated successfully."}


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "Admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator access required")
    return current_user


@router.get("/users", response_model=list[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return db.query(User).order_by(User.full_name.asc()).all()


@router.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminUserCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    existing = db.query(User).filter(User.email == str(payload.email).lower()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    user = User(
        full_name=payload.full_name.strip(),
        email=str(payload.email).lower(),
        role=payload.role,
        department=payload.department,
        is_active=payload.is_active,
        hashed_password=hash_password(payload.password),
    )
    try:
        db.add(user)
        db.flush()
        create_account_notification(
            db,
            user=user,
            actor=admin,
            title="Your OpsTrack account is ready",
            message="An administrator created your OpsTrack account.",
            notification_type="account_created",
        )
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        ) from error
    db.refresh(user)
    logger.info(
        "Administrator created a user account (actor_id=%s, user_id=%s).",
        admin.id,
        user.id,
    )
    return user


@router.put("/users/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    payload: AdminUserUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    changes = payload.model_dump(exclude_unset=True)
    if "email" in changes:
        changes["email"] = str(changes["email"]).lower()
        duplicate = db.query(User).filter(User.email == changes["email"], User.id != user_id).first()
        if duplicate:
            raise HTTPException(status_code=409, detail="Email already registered")
    if "password" in changes:
        user.hashed_password = hash_password(changes.pop("password"))

    previous_role = user.role
    previous_is_active = user.is_active

    if changes.get("is_active") is False and user.role == "Admin":
        active_admins = db.query(User).filter(User.role == "Admin", User.is_active == True).count()
        if active_admins <= 1:
            raise HTTPException(status_code=409, detail="The last active administrator cannot be deactivated")
    if changes.get("role") is not None and changes["role"] != "Admin" and user.role == "Admin":
        active_admins = db.query(User).filter(User.role == "Admin", User.is_active == True).count()
        if active_admins <= 1:
            raise HTTPException(status_code=409, detail="The last active administrator cannot lose administrator access")

    for key, value in changes.items():
        setattr(user, key, value)
    role_changed = user.role != previous_role
    active_changed = user.is_active != previous_is_active
    if role_changed:
        create_account_notification(
            db,
            user=user,
            actor=admin,
            title="Your OpsTrack role changed",
            message=f"Your OpsTrack role is now {user.role}.",
            notification_type="account_role_changed",
        )
    if active_changed:
        active = user.is_active
        create_account_notification(
            db,
            user=user,
            actor=admin,
            title=(
                "Your OpsTrack account was reactivated"
                if active
                else "Your OpsTrack account was deactivated"
            ),
            message=(
                "You can sign in to OpsTrack again."
                if active
                else "Your OpsTrack account has been deactivated."
            ),
            notification_type=(
                "account_reactivated" if active else "account_deactivated"
            ),
        )
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        ) from error
    db.refresh(user)
    if role_changed or active_changed:
        logger.info(
            "Administrator updated user access (actor_id=%s, user_id=%s, "
            "role_changed=%s, active_changed=%s).",
            admin.id,
            user.id,
            role_changed,
            active_changed,
        )
    return user


@router.put("/me", response_model=UserResponse)
def update_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    changes = payload.model_dump(exclude_unset=True)
    if "password" in changes:
        current_user.hashed_password = hash_password(changes.pop("password"))
    for key, value in changes.items():
        setattr(current_user, key, value)
    db.commit()
    db.refresh(current_user)
    return current_user