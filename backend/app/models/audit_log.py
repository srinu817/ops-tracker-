
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.sql import func

from app.database.connection import Base


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    # Preserve the actor's name even if their user account is later removed.
    user_name = Column(String(100), nullable=False)

    action = Column(String(20), nullable=False, index=True)
    module = Column(String(50), nullable=False, index=True)

    entity_id = Column(String(100), nullable=True, index=True)
    entity_name = Column(String(255), nullable=True)

    old_data = Column(Text, nullable=True)
    new_data = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True
    )
