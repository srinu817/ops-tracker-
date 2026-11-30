
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class AuditLogResponse(BaseModel):
    id: int
    user_id: int
    user_name: str

    action: str
    module: str

    entity_id: Optional[str] = None
    entity_name: Optional[str] = None

    old_data: Optional[str] = None
    new_data: Optional[str] = None

    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
