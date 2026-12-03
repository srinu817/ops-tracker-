"""Add optional departments to records and follow-ups."""

from alembic import op
import sqlalchemy as sa


revision = "20261203_0006"
down_revision = "20261202_0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    for table in ("records", "follow_ups"):
        if table not in tables:
            continue
        columns = {column["name"] for column in inspector.get_columns(table)}
        if "department" not in columns:
            op.add_column(
                table,
                sa.Column("department", sa.String(length=50), nullable=True),
            )


def downgrade() -> None:
    pass
