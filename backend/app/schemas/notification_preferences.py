from pydantic import AnyHttpUrl, BaseModel, Field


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


class PushSubscriptionRequest(BaseModel):
    endpoint: AnyHttpUrl
    keys: PushSubscriptionKeys


class PushSubscriptionDelete(BaseModel):
    endpoint: AnyHttpUrl
