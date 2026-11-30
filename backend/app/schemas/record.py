
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime, date
from typing import Optional


class RecordCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None

    type: str = "Task"
    sub_type: Optional[str] = None

    status: str = "Open"
    priority: str = "Medium"

    start_date: Optional[date] = None
    due_date: Optional[date] = None
    extended_due_date: Optional[date] = None

    assigned_to: Optional[str] = None
    team: Optional[str] = None

    contact_person: Optional[str] = None
    contact_email: Optional[str] = None

    next_action: Optional[str] = None


class RecordUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = None

    type: Optional[str] = None
    sub_type: Optional[str] = None

    status: Optional[str] = None
    priority: Optional[str] = None

    start_date: Optional[date] = None
    due_date: Optional[date] = None
    extended_due_date: Optional[date] = None

    assigned_to: Optional[str] = None
    team: Optional[str] = None

    contact_person: Optional[str] = None
    contact_email: Optional[str] = None

    next_action: Optional[str] = None


class RecordResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None

    type: str
    sub_type: Optional[str] = None

    status: str
    priority: str

    start_date: Optional[date] = None
    due_date: Optional[date] = None
    extended_due_date: Optional[date] = None

    assigned_to: Optional[str] = None
    team: Optional[str] = None

    contact_person: Optional[str] = None
    contact_email: Optional[str] = None

    next_action: Optional[str] = None

    owner_id: int
    created_by: int
    created_by_name: str
    updated_by: Optional[int] = None
    updated_by_name: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
