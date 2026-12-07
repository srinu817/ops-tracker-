import base64
import re

from pydantic import AnyHttpUrl, BaseModel, Field
from pydantic import field_validator


class NotificationPreferencesUpdate(BaseModel):
    record_created: bool
    record_updated: bool
    scheduled_reminders: bool
    assignment_notifications: bool
    browser_push: bool
    in_app: bool


class NotificationPreferencesResponse(NotificationPreferencesUpdate):
    pass


class PushSubscriptionKeys(BaseModel):
    p256dh: str = Field(min_length=1, max_length=255)
    auth: str = Field(min_length=1, max_length=255)

    @field_validator("p256dh", "auth")
    @classmethod
    def validate_key_material(cls, value: str, info):
        if not re.fullmatch(r"[A-Za-z0-9_-]+", value):
            raise ValueError("Push subscription keys must be URL-safe Base64.")
        padded = value + "=" * ((4 - len(value) % 4) % 4)
        try:
            decoded = base64.b64decode(padded, altchars=b"-_", validate=True)
        except ValueError as error:
            raise ValueError("Push subscription key is invalid.") from error
        expected_length = 65 if info.field_name == "p256dh" else 16
        if len(decoded) != expected_length:
            raise ValueError("Push subscription key has an invalid length.")
        if info.field_name == "p256dh" and decoded[0] != 4:
            raise ValueError("Push p256dh key must be an uncompressed P-256 point.")
        return value


class PushSubscriptionRequest(BaseModel):
    endpoint: AnyHttpUrl
    keys: PushSubscriptionKeys

    @field_validator("endpoint")
    @classmethod
    def require_https_endpoint(cls, value: AnyHttpUrl):
        if value.scheme != "https":
            raise ValueError("Push subscription endpoints must use HTTPS.")
        return value


class PushSubscriptionDelete(BaseModel):
    endpoint: AnyHttpUrl
