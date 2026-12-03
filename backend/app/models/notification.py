from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String, Text

from app.database.connection import Base

from app.database.connection import get_db


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        Index(
            "uq_reminder_notification_user",
            "reminder_delivery_id",
            "user_id",
            unique=True,
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)

    notification_type = Column(String(50), nullable=False, default="reminder")

    record_id = Column(String(50), nullable=True, index=True)
    reminder_delivery_id = Column(Integer, nullable=True)

    is_read = Column(Boolean, default=False, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    read_at = Column(DateTime(timezone=True), nullable=True)