"""Add record reminder fields and persistent reminder delivery history."""

from alembic import op
import sqlalchemy as sa


revision = "20261202_0002"
down_revision = "20261130_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    record_columns = {column["name"] for column in inspector.get_columns("records")}
    if "due_time" not in record_columns:
        op.add_column("records", sa.Column("due_time", sa.Time(), nullable=True))
    if "reminder_frequency" not in record_columns:
        op.add_column("records", sa.Column("reminder_frequency", sa.String(length=20), nullable=True))
    if "reminder_enabled" not in record_columns:
        op.add_column(
            "records",
            sa.Column("reminder_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        )

    if "reminder_deliveries" not in inspector.get_table_names():
        op.create_table(
            "reminder_deliveries",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("record_id", sa.Integer(), sa.ForeignKey("records.id", ondelete="CASCADE"), nullable=False),
            sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("delivered_at", sa.DateTime(timezone=True)),
            sa.Column("notification_id", sa.Integer(), sa.ForeignKey("notifications.id", ondelete="SET NULL")),
            sa.UniqueConstraint("record_id", "scheduled_at", name="uq_record_reminder_schedule"),
        )
        op.create_index("ix_reminder_deliveries_id", "reminder_deliveries", ["id"])
        op.create_index("ix_reminder_deliveries_record_id", "reminder_deliveries", ["record_id"])
        op.create_index("ix_reminder_deliveries_scheduled_at", "reminder_deliveries", ["scheduled_at"])


def downgrade() -> None:
    pass
