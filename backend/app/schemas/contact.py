
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class ContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    team: Optional[str] = Field(default=None, max_length=100)
    role: Optional[str] = Field(default=None, max_length=150)


class ContactUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    team: Optional[str] = Field(default=None, max_length=100)
    role: Optional[str] = Field(default=None, max_length=150)


class ContactResponse(BaseModel):
    id: int
    name: str
    email: str
    team: Optional[str] = None
    role: Optional[str] = None

    created_by: int
    created_by_name: str
    created_at: datetime

    updated_by: Optional[int] = None
    updated_by_name: Optional[str] = None
    updated_at: Optional[datetime] = None


class ContactActivityResponse(BaseModel):
    message: str
    contact: ContactResponse
