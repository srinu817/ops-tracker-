"""Add persistent reminder schedules, notification preferences and web push."""

from alembic import op
import sqlalchemy as sa


revision = "20261203_0007"
down_revision = "20261203_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "records" in tables:
        columns = {column["name"] for column in inspector.get_columns("records")}
        if "reminder_at" not in columns:
            op.add_column(
                "records",
                sa.Column("reminder_at", sa.DateTime(timezone=True), nullable=True),
            )
        if "reminder_offset_minutes" not in columns:
            op.add_column(
                "records",
                sa.Column("reminder_offset_minutes", sa.Integer(), nullable=True),
            )
        if "scheduled_timezone" not in columns:
            op.add_column(
                "records",
                sa.Column(
                    "scheduled_timezone",
                    sa.String(length=64),
                    nullable=False,
                    server_default="Asia/Kolkata",
                ),
            )
        indexes = {index["name"] for index in sa.inspect(bind).get_indexes("records")}
        if "ix_records_reminder_at" not in indexes:
            op.create_index("ix_records_reminder_at", "records", ["reminder_at"])

    if "notifications" in tables:
        columns = {
            column["name"]
            for column in sa.inspect(bind).get_columns("notifications")
        }
        if "in_app_enabled" not in columns:
            op.add_column(
                "notifications",
                sa.Column(
                    "in_app_enabled",
                    sa.Boolean(),
                    nullable=False,
                    server_default=sa.true(),
                ),
            )

    if "notification_preferences" not in tables:
        op.create_table(
            "notification_preferences",
            sa.Column(
                "user_id",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                primary_key=True,
            ),
            sa.Column("record_created", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("record_updated", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("scheduled_reminders", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("assignment_notifications", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("browser_push", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("in_app", sa.Boolean(), nullable=False, server_default=sa.true()),
        )

    if "push_subscriptions" not in tables:
        op.create_table(
            "push_subscriptions",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "user_id",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("endpoint", sa.String(length=2048), nullable=False),
            sa.Column("p256dh", sa.String(length=255), nullable=False),
            sa.Column("auth", sa.String(length=255), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.func.now(),
            ),
            sa.UniqueConstraint("endpoint", name="uq_push_subscription_endpoint"),
        )
        op.create_index(
            "ix_push_subscriptions_user_id",
            "push_subscriptions",
            ["user_id"],
        )

    if "push_deliveries" not in tables:
        op.create_table(
            "push_deliveries",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "notification_id",
                sa.Integer(),
                sa.ForeignKey("notifications.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "subscription_id",
                sa.Integer(),
                sa.ForeignKey("push_subscriptions.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
            sa.Column(
                "next_attempt_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.func.now(),
            ),
            sa.Column("attempted_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("delivered_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("failed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_error", sa.Text(), nullable=True),
            sa.UniqueConstraint(
                "notification_id",
                "subscription_id",
                name="uq_push_delivery_notification_subscription",
            ),
        )
        op.create_index(
            "ix_push_delivery_due",
            "push_deliveries",
            ["next_attempt_at", "delivered_at", "failed_at"],
        )


def downgrade() -> None:
    pass
