"""Associate reminder notifications with their delivery occurrence."""

from alembic import op
import sqlalchemy as sa


revision = "20261202_0004"
down_revision = "20261202_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "notifications" not in inspector.get_table_names():
        return

    columns = {column["name"] for column in inspector.get_columns("notifications")}
    if "reminder_delivery_id" not in columns:
        op.add_column(
            "notifications",
            sa.Column("reminder_delivery_id", sa.Integer(), nullable=True),
        )

    indexes = {index["name"] for index in inspector.get_indexes("notifications")}
    if "uq_reminder_notification_user" not in indexes:
        op.create_index(
            "uq_reminder_notification_user",
            "notifications",
            ["reminder_delivery_id", "user_id"],
            unique=True,
        )


def downgrade() -> None:
    pass
