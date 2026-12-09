
from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, ConfigDict, Field


class NotificationBase(BaseModel):
    title: str
    message: str
    notification_type: str = "reminder"
    record_id: Optional[str] = None


class NotificationCreate(NotificationBase):
    user_id: int


class NotificationResponse(NotificationBase):
    id: int
    user_id: int
    is_read: bool
    in_app_enabled: bool = True
    created_at: datetime
    read_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class NotificationReadUpdate(BaseModel):
    is_read: bool = True


class NotificationBulkDelete(BaseModel):
    notification_ids: list[Annotated[int, Field(gt=0)]] = Field(min_length=1)
