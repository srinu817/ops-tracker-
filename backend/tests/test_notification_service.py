import unittest
from datetime import date, datetime, time, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

from app.models.notification import Notification
from app.services.notification_service import notify_record_created
from app.services.reminder_schedule import compute_reminder_schedule


class NotificationServiceTests(unittest.TestCase):
    def test_record_creation_targets_creator_instead_of_broadcasting(self):
        creator = SimpleNamespace(id=1, full_name="Alex")
        record = SimpleNamespace(id=42, title="CSDD HO Meeting", assigned_to=None)
        db = MagicMock()
        db.get.return_value = None

        notify_record_created(db, record, creator)

        db.add.assert_called_once()
        notification = db.add.call_args.args[0]
        self.assertIsInstance(notification, Notification)
        self.assertEqual(notification.user_id, creator.id)
        self.assertEqual(notification.record_id, str(record.id))
        self.assertEqual(notification.notification_type, "record_created")
        self.assertTrue(notification.in_app_enabled)

    def test_assignment_notification_targets_only_the_registered_assignee(self):
        creator = SimpleNamespace(id=1, full_name="Alex")
        assignee = SimpleNamespace(id=2, full_name="Jordan", email="jordan@example.com")
        record = SimpleNamespace(
            id=42,
            title="CSDD HO Meeting",
            assigned_to="jordan@example.com",
        )
        db = MagicMock()
        db.get.return_value = None
        db.query.return_value.filter.return_value.first.return_value = assignee

        notify_record_created(db, record, creator)

        notified_user_ids = {
            call.args[0].user_id for call in db.add.call_args_list
        }
        self.assertEqual(notified_user_ids, {creator.id, assignee.id})

    def test_record_created_preference_can_disable_notification(self):
        creator = SimpleNamespace(id=1, full_name="Alex")
        record = SimpleNamespace(id=42, title="CSDD HO Meeting", assigned_to=None)
        db = MagicMock()
        db.get.return_value = SimpleNamespace(
            record_created=False,
            record_updated=True,
            scheduled_reminders=True,
            assignment_notifications=True,
            browser_push=False,
            in_app=True,
        )

        notify_record_created(db, record, creator)

        db.add.assert_not_called()

    def test_custom_reminder_offset_is_converted_using_record_timezone(self):
        scheduled_at, offset = compute_reminder_schedule(
            mode="offset",
            due_date=date(2027, 1, 1),
            due_time=time(15, 0),
            scheduled_timezone="Asia/Kolkata",
            reminder_at=None,
            reminder_offset_minutes=10,
        )

        self.assertEqual(offset, 10)
        self.assertEqual(
            scheduled_at,
            datetime(2027, 1, 1, 9, 20, tzinfo=timezone.utc),
        )

    def test_custom_reminder_must_be_before_the_event(self):
        with self.assertRaisesRegex(ValueError, "before the record"):
            compute_reminder_schedule(
                mode="custom",
                due_date=date(2027, 1, 1),
                due_time=time(15, 0),
                scheduled_timezone="Asia/Kolkata",
                reminder_at=datetime(2027, 1, 1, 10, 0, tzinfo=timezone.utc),
                reminder_offset_minutes=None,
            )

    def test_enabled_offset_reminder_requires_event_date_and_time(self):
        with self.assertRaisesRegex(ValueError, "scheduled date and time"):
            compute_reminder_schedule(
                mode="offset",
                due_date=date(2027, 1, 1),
                due_time=None,
                scheduled_timezone="Asia/Kolkata",
                reminder_at=None,
                reminder_offset_minutes=5,
            )

    def test_custom_reminder_preserves_timezone_aware_schedule(self):
        scheduled_at, offset = compute_reminder_schedule(
            mode="custom",
            due_date=date(2027, 1, 1),
            due_time=time(15, 0),
            scheduled_timezone="Asia/Kolkata",
            reminder_at=datetime(2027, 1, 1, 9, 20, tzinfo=timezone.utc),
            reminder_offset_minutes=None,
        )

        self.assertEqual(
            scheduled_at,
            datetime(2027, 1, 1, 9, 20, tzinfo=timezone.utc),
        )
        self.assertIsNone(offset)

    def test_rejects_nonexistent_local_time_during_dst_transition(self):
        with self.assertRaisesRegex(ValueError, "does not exist"):
            compute_reminder_schedule(
                mode="offset",
                due_date=date(2027, 3, 14),
                due_time=time(2, 30),
                scheduled_timezone="America/New_York",
                reminder_at=None,
                reminder_offset_minutes=10,
            )


if __name__ == "__main__":
    unittest.main()
