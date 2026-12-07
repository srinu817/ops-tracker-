
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime, date, time
from enum import Enum
from typing import Literal, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import field_validator

from app.schemas.common import Department, RecordStatus, RecordSubType


class IndiaStateRegion(str, Enum):
    ANDHRA_PRADESH = "Andhra Pradesh"
    ARUNACHAL_PRADESH = "Arunachal Pradesh"
    ASSAM = "Assam"
    BIHAR = "Bihar"
    CHHATTISGARH = "Chhattisgarh"
    GOA = "Goa"
    GUJARAT = "Gujarat"
    HARYANA = "Haryana"
    HIMACHAL_PRADESH = "Himachal Pradesh"
    JHARKHAND = "Jharkhand"
    KARNATAKA = "Karnataka"
    KERALA = "Kerala"
    MADHYA_PRADESH = "Madhya Pradesh"
    MAHARASHTRA = "Maharashtra"
    MANIPUR = "Manipur"
    MEGHALAYA = "Meghalaya"
    MIZORAM = "Mizoram"
    NAGALAND = "Nagaland"
    ODISHA = "Odisha"
    PUNJAB = "Punjab"
    RAJASTHAN = "Rajasthan"
    SIKKIM = "Sikkim"
    TAMIL_NADU = "Tamil Nadu"
    TELANGANA = "Telangana"
    TRIPURA = "Tripura"
    UTTAR_PRADESH = "Uttar Pradesh"
    UTTARAKHAND = "Uttarakhand"
    WEST_BENGAL = "West Bengal"
    ANDAMAN_AND_NICOBAR_ISLANDS = "Andaman and Nicobar Islands"
    CHANDIGARH = "Chandigarh"
    DADRA_NAGAR_HAVELI_DAMAN_DIU = "Dadra and Nagar Haveli and Daman and Diu"
    DELHI = "Delhi"
    JAMMU_AND_KASHMIR = "Jammu and Kashmir"
    LADAKH = "Ladakh"
    LAKSHADWEEP = "Lakshadweep"
    PUDUCHERRY = "Puducherry"


class RecordCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None

    type: Literal["Task", "Issue"] = "Task"
    sub_type: Optional[RecordSubType] = None
    state: Optional[IndiaStateRegion] = None
    department: Optional[Department] = None

    status: RecordStatus = "Open"
    priority: str = "Medium"

    start_date: Optional[date] = None
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    reminder_frequency: Optional[str] = None
    reminder_enabled: bool = True
    reminder_mode: Optional[Literal["disabled", "offset", "custom", "legacy"]] = None
    reminder_at: Optional[datetime] = None
    reminder_offset_minutes: Optional[int] = Field(default=None, ge=1, le=525600)
    scheduled_timezone: str = Field(
        default="Asia/Kolkata",
        min_length=1,
        max_length=64,
    )
    extended_due_date: Optional[date] = None

    assigned_to: Optional[str] = None
    team: Optional[str] = None

    contact_person: Optional[str] = None
    contact_email: Optional[str] = None
    contact_id: Optional[int] = None

    next_action: Optional[str] = None

    @field_validator("scheduled_timezone")
    @classmethod
    def validate_scheduled_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, TypeError) as error:
            raise ValueError("Choose a valid IANA timezone.") from error
        return value


class RecordUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = None

    type: Optional[Literal["Task", "Issue"]] = None
    sub_type: Optional[str] = None
    state: Optional[IndiaStateRegion] = None
    department: Optional[Department] = None

    status: Optional[str] = None
    priority: Optional[str] = None

    start_date: Optional[date] = None
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    reminder_frequency: Optional[str] = None
    reminder_enabled: Optional[bool] = None
    reminder_mode: Optional[Literal["disabled", "offset", "custom", "legacy"]] = None
    reminder_at: Optional[datetime] = None
    reminder_offset_minutes: Optional[int] = Field(default=None, ge=1, le=525600)
    scheduled_timezone: Optional[str] = Field(default=None, max_length=64)
    extended_due_date: Optional[date] = None

    assigned_to: Optional[str] = None
    team: Optional[str] = None

    contact_person: Optional[str] = None
    contact_email: Optional[str] = None
    contact_id: Optional[int] = None

    next_action: Optional[str] = None

    @field_validator("scheduled_timezone")
    @classmethod
    def validate_scheduled_timezone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, TypeError) as error:
            raise ValueError("Choose a valid IANA timezone.") from error
        return value


class RecordResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None

    type: str
    sub_type: Optional[str] = None
    state: Optional[IndiaStateRegion] = None
    department: Optional[Department] = None

    status: str
    priority: str

    start_date: Optional[date] = None
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    reminder_frequency: Optional[str] = None
    reminder_enabled: bool = True
    reminder_mode: str = "disabled"
    reminder_at: Optional[datetime] = None
    reminder_offset_minutes: Optional[int] = None
    scheduled_timezone: str = "Asia/Kolkata"
    extended_due_date: Optional[date] = None

    assigned_to: Optional[str] = None
    team: Optional[str] = None

    contact_person: Optional[str] = None
    contact_email: Optional[str] = None
    contact_id: Optional[int] = None

    next_action: Optional[str] = None

    owner_id: int
    created_by: int
    created_by_name: str
    updated_by: Optional[int] = None
    updated_by_name: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
