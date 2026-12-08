"""Track push-provider acceptance separately from notification display."""

from alembic import op
import sqlalchemy as sa


revision = "20261208_0009"
down_revision = "20261207_0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "push_deliveries" not in tables:
        return

    columns = {
        column["name"]
        for column in sa.inspect(bind).get_columns("push_deliveries")
    }
    if "provider_accepted_at" not in columns:
        op.add_column(
            "push_deliveries",
            sa.Column("provider_accepted_at", sa.DateTime(timezone=True)),
        )
    if "delivered_at" in columns:
        op.execute(
            sa.text(
                "UPDATE push_deliveries "
                "SET provider_accepted_at = delivered_at "
                "WHERE provider_accepted_at IS NULL AND delivered_at IS NOT NULL"
            )
        )

    indexes = {
        index["name"]: tuple(index["column_names"])
        for index in sa.inspect(bind).get_indexes("push_deliveries")
    }
    expected_index = (
        "next_attempt_at",
        "provider_accepted_at",
        "failed_at",
    )
    if indexes.get("ix_push_delivery_due") != expected_index:
        if "ix_push_delivery_due" in indexes:
            op.drop_index("ix_push_delivery_due", table_name="push_deliveries")
        op.create_index(
            "ix_push_delivery_due",
            "push_deliveries",
            list(expected_index),
        )


def downgrade() -> None:
    bind = op.get_bind()
    if "push_deliveries" in sa.inspect(bind).get_table_names():
        columns = {
            column["name"]
            for column in sa.inspect(bind).get_columns("push_deliveries")
        }
        if "provider_accepted_at" in columns:
            indexes = {
                index["name"]: tuple(index["column_names"])
                for index in sa.inspect(bind).get_indexes("push_deliveries")
            }
            if indexes.get("ix_push_delivery_due", ()) == (
                "next_attempt_at",
                "provider_accepted_at",
                "failed_at",
            ):
                op.drop_index(
                    "ix_push_delivery_due",
                    table_name="push_deliveries",
                )
            op.drop_column("push_deliveries", "provider_accepted_at")
