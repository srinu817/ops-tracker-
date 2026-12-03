"""Track reminder email delivery attempts."""

from alembic import op
import sqlalchemy as sa


revision = "20261202_0003"
down_revision = "20261202_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "reminder_deliveries" not in inspector.get_table_names():
        return

    columns = {
        column["name"]
        for column in inspector.get_columns("reminder_deliveries")
    }
    new_columns = (
        ("email_recipient", sa.String(length=255)),
        ("email_attempted_at", sa.DateTime(timezone=True)),
        ("email_sent_at", sa.DateTime(timezone=True)),
        ("email_error", sa.Text()),
    )
    for name, column_type in new_columns:
        if name not in columns:
            op.add_column(
                "reminder_deliveries",
                sa.Column(name, column_type, nullable=True),
            )


def downgrade() -> None:
    pass
