from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import Department


class FollowUpBase(BaseModel):
    record_id: Optional[int] = None
    title: str = Field(min_length=1, max_length=200)
    due_date: Optional[date] = None
    department: Optional[Department] = None
    status: str = Field(default="Pending", max_length=50)
    priority: str = Field(default="Medium", max_length=50)
    notes: Optional[str] = None


class FollowUpCreate(FollowUpBase):
    pass


class FollowUpUpdate(BaseModel):
    record_id: Optional[int] = None
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    due_date: Optional[date] = None
    department: Optional[Department] = None
    status: Optional[str] = Field(default=None, max_length=50)
    priority: Optional[str] = Field(default=None, max_length=50)
    notes: Optional[str] = None


class FollowUpResponse(FollowUpBase):
    id: int
    owner_id: int
    created_by: int
    created_by_name: str
    updated_by: Optional[int] = None
    updated_by_name: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)
