from sqlalchemy import Boolean, Column, ForeignKey

from app.database.connection import Base


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    user_id = Column(
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    record_created = Column(Boolean, nullable=False, default=True)
    record_updated = Column(Boolean, nullable=False, default=True)
    scheduled_reminders = Column(Boolean, nullable=False, default=True)
    assignment_notifications = Column(Boolean, nullable=False, default=True)
    browser_push = Column(Boolean, nullable=False, default=False)
    in_app = Column(Boolean, nullable=False, default=True)
