"""Add administrator fields and record contact relationships."""

from alembic import op
import sqlalchemy as sa


revision = "20261207_0008"
down_revision = "20261203_0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if "users" in inspector.get_table_names():
        columns = {column["name"] for column in inspector.get_columns("users")}
        if "role" not in columns:
            op.add_column(
                "users",
                sa.Column(
                    "role",
                    sa.String(length=30),
                    nullable=False,
                    server_default="User",
                ),
            )
        if "department" not in columns:
            op.add_column(
                "users",
                sa.Column("department", sa.String(length=100), nullable=True),
            )

        # Existing users are not public accounts and should remain usable.
        op.execute(
            sa.text(
                "UPDATE users SET role = 'Admin' "
                "WHERE id = (SELECT id FROM users ORDER BY id ASC LIMIT 1)"
            )
        )

    if "records" in inspector.get_table_names():
        columns = {column["name"] for column in inspector.get_columns("records")}
        if "contact_id" not in columns:
            op.add_column(
                "records",
                sa.Column("contact_id", sa.Integer(), nullable=True),
            )
        foreign_keys = {
            fk["name"]
            for fk in inspector.get_foreign_keys("records")
            if fk["name"]
        }
        if (
            bind.dialect.name != "sqlite"
            and "fk_records_contact_id_contacts" not in foreign_keys
        ):
            op.create_foreign_key(
                "fk_records_contact_id_contacts",
                "records",
                "contacts",
                ["contact_id"],
                ["id"],
                ondelete="SET NULL",
            )



def downgrade() -> None:
    pass
