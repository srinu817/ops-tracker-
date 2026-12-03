"""Add an optional state or union territory to records."""

from alembic import op
import sqlalchemy as sa


revision = "20261202_0005"
down_revision = "20261202_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "records" not in inspector.get_table_names():
        return

    columns = {column["name"] for column in inspector.get_columns("records")}
    if "state" not in columns:
        op.add_column(
            "records",
            sa.Column("state", sa.String(length=100), nullable=True),
        )


def downgrade() -> None:
    pass
