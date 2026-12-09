import unittest
from types import SimpleNamespace

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.connection import Base
from app.models.notification import Notification
from app.models.notification_preference import NotificationPreference
from app.models.user import User
from app.routes.notifications import (
    delete_all_notifications,
    delete_notification,
    delete_selected_notifications,
    get_unread_count,
)
from app.schemas.notification import NotificationBulkDelete


class NotificationDeletionTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(
            bind=self.engine,
            tables=[
                User.__table__,
                Notification.__table__,
                NotificationPreference.__table__,
            ],
        )
        self.session_factory = sessionmaker(bind=self.engine)
        self.db = self.session_factory()
        self.user = User(
            full_name="Alex",
            email="alex@example.test",
            hashed_password="unused",
            role="User",
            is_active=True,
        )
        self.other_user = User(
            full_name="Jordan",
            email="jordan@example.test",
            hashed_password="unused",
            role="User",
            is_active=True,
        )
        self.db.add_all([self.user, self.other_user])
        self.db.flush()
        self.own_notifications = [
            Notification(
                user_id=self.user.id,
                title=f"Own {index}",
                message="Account update",
                notification_type="account_update",
            )
            for index in range(2)
        ]
        self.other_notification = Notification(
            user_id=self.other_user.id,
            title="Private",
            message="Other user's update",
            notification_type="account_update",
        )
        self.db.add_all([*self.own_notifications, self.other_notification])
        self.db.commit()
        self.current_user = SimpleNamespace(id=self.user.id)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_single_delete_checks_owner_and_updates_unread_count(self):
        notification = self.own_notifications[0]
        self.assertEqual(get_unread_count(self.db, self.current_user)["unread_count"], 2)

        response = delete_notification(
            notification.id,
            self.db,
            self.current_user,
        )

        self.assertEqual(response.status_code, 204)
        self.assertIsNone(self.db.get(Notification, notification.id))
        self.assertEqual(get_unread_count(self.db, self.current_user)["unread_count"], 1)

    def test_single_delete_cannot_remove_another_users_notification(self):
        with self.assertRaises(HTTPException) as raised:
            delete_notification(
                self.other_notification.id,
                self.db,
                self.current_user,
            )

        self.assertEqual(raised.exception.status_code, 404)
        self.assertIsNotNone(self.db.get(Notification, self.other_notification.id))

    def test_bulk_delete_rejects_mixed_ownership_without_deleting_anything(self):
        with self.assertRaises(HTTPException) as raised:
            delete_selected_notifications(
                NotificationBulkDelete(
                    notification_ids=[
                        self.own_notifications[0].id,
                        self.other_notification.id,
                    ]
                ),
                self.db,
                self.current_user,
            )

        self.assertEqual(raised.exception.status_code, 404)
        self.assertIsNotNone(
            self.db.get(Notification, self.own_notifications[0].id)
        )
        self.assertIsNotNone(
            self.db.get(Notification, self.other_notification.id)
        )

    def test_bulk_and_delete_all_only_remove_current_users_notifications(self):
        selected_result = delete_selected_notifications(
            NotificationBulkDelete(
                notification_ids=[
                    self.own_notifications[0].id,
                    self.own_notifications[1].id,
                    self.own_notifications[1].id,
                ]
            ),
            self.db,
            self.current_user,
        )
        self.assertEqual(selected_result["deleted_count"], 2)
        self.assertEqual(get_unread_count(self.db, self.current_user)["unread_count"], 0)

        self.db.add(
            Notification(
                user_id=self.user.id,
                title="Another own notification",
                message="Still private",
                notification_type="account_update",
            )
        )
        self.db.commit()

        all_result = delete_all_notifications(self.db, self.current_user)

        self.assertEqual(all_result["deleted_count"], 1)
        self.assertIsNotNone(self.db.get(Notification, self.other_notification.id))


if __name__ == "__main__":
    unittest.main()
