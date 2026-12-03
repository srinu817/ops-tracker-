import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock

from app.models.notification import Notification
from app.services.notification_service import notify_workspace_users


class NotificationServiceTests(unittest.TestCase):
    def test_notifies_active_users_without_duplicating_unread_notifications(self):
        existing_notifications = MagicMock()
        existing_notifications.filter.return_value.all.return_value = [(1,)]
        active_users = MagicMock()
        active_users.filter.return_value.all.return_value = [
            SimpleNamespace(id=1),
            SimpleNamespace(id=2),
        ]
        db = MagicMock()
        db.query.side_effect = [existing_notifications, active_users]

        created_count = notify_workspace_users(
            db,
            record_id=42,
            title="Record updated",
            message='User updated "Incident".',
            notification_type="record_updated",
        )

        self.assertEqual(created_count, 1)
        db.add_all.assert_called_once()
        notifications = db.add_all.call_args.args[0]
        self.assertEqual(len(notifications), 1)
        self.assertIsInstance(notifications[0], Notification)
        self.assertEqual(notifications[0].user_id, 2)
        self.assertEqual(notifications[0].record_id, "42")
        self.assertEqual(notifications[0].notification_type, "record_updated")
        db.flush.assert_called_once()
        db.commit.assert_not_called()


if __name__ == "__main__":
    unittest.main()
