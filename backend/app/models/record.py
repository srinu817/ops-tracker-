
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Date,
    Time,
    Boolean,
    ForeignKey,
)
from sqlalchemy.sql import func

from app.database.connection import Base


class Record(Base):
    __tablename__ = "records"

    id = Column(Integer, primary_key=True, index=True)

    # Basic information
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)

    # Record classification
    type = Column(String(50), default="Task", nullable=False)
    sub_type = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    department = Column(String(50), nullable=True)

    # Status and priority
    status = Column(String(50), default="Open", nullable=False)
    priority = Column(String(50), default="Medium", nullable=False)

    # Dates
    start_date = Column(Date, nullable=True)
    due_date = Column(Date, nullable=True)
    due_time = Column(Time(timezone=False), nullable=True)
    reminder_frequency = Column(String(20), nullable=True)
    reminder_enabled = Column(Boolean, nullable=False, default=True)
    reminder_at = Column(DateTime(timezone=True), nullable=True, index=True)
    reminder_offset_minutes = Column(Integer, nullable=True)
    scheduled_timezone = Column(
        String(64),
        nullable=False,
        default="Asia/Kolkata",
        server_default="Asia/Kolkata",
    )
    # Keeps the original commitment date intact when a deadline is extended.
    extended_due_date = Column(Date, nullable=True)

    # Assignment information
    assigned_to = Column(String(150), nullable=True)
    team = Column(String(150), nullable=True)

    # Contact information
    contact_person = Column(String(150), nullable=True)
    contact_email = Column(String(255), nullable=True)
    contact_id = Column(
        Integer,
        ForeignKey("contacts.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Follow-up information
    next_action = Column(Text, nullable=True)

    # Record owner
    owner_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )
    updated_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    # Timestamps
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
