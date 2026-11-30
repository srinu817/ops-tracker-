import json
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.models.user import User


def log_activity(
    db: Session,
    user: User,
    action: str,
    module: str,
    entity_id=None,
    entity_name=None,
    old_data=None,
    new_data=None,
):
    audit_entry = AuditLog(
        user_id=user.id,
        user_name=user.full_name,
        action=action.upper(),
        module=module,
        entity_id=str(entity_id) if entity_id is not None else None,
        entity_name=entity_name,
        old_data=json.dumps(old_data, default=str) if old_data is not None else None,
        new_data=json.dumps(new_data, default=str) if new_data is not None else None,
        created_at=datetime.now(timezone.utc),
    )

    db.add(audit_entry)
    return audit_entry