"""Create the OpsTrack schema without modifying existing tables."""

from alembic import op
import sqlalchemy as sa


revision = "20261130_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    existing = set(sa.inspect(op.get_bind()).get_table_names())

    if "users" not in existing:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("full_name", sa.String(length=100), nullable=False),
            sa.Column("email", sa.String(length=255), nullable=False, unique=True),
            sa.Column("hashed_password", sa.String(length=255), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        )
        op.create_index("ix_users_id", "users", ["id"])
        op.create_index("ix_users_email", "users", ["email"])

    if "records" not in existing:
        op.create_table(
            "records",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("description", sa.Text()),
            sa.Column("type", sa.String(length=50), nullable=False, server_default="Task"),
            sa.Column("sub_type", sa.String(length=100)),
            sa.Column("status", sa.String(length=50), nullable=False, server_default="Open"),
            sa.Column("priority", sa.String(length=50), nullable=False, server_default="Medium"),
            sa.Column("start_date", sa.Date()),
            sa.Column("due_date", sa.Date()),
            sa.Column("extended_due_date", sa.Date()),
            sa.Column("assigned_to", sa.String(length=150)),
            sa.Column("team", sa.String(length=150)),
            sa.Column("contact_person", sa.String(length=150)),
            sa.Column("contact_email", sa.String(length=255)),
            sa.Column("next_action", sa.Text()),
            sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_records_id", "records", ["id"])
        op.create_index("ix_records_owner_id", "records", ["owner_id"])

    if "contacts" not in existing:
        op.create_table(
            "contacts",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("team", sa.String(length=100)),
            sa.Column("role", sa.String(length=150)),
            sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id")),
            sa.Column("updated_at", sa.DateTime(timezone=True)),
        )
        op.create_index("ix_contacts_id", "contacts", ["id"])
        op.create_index("ix_contacts_email", "contacts", ["email"])

    if "follow_ups" not in existing:
        op.create_table(
            "follow_ups",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("record_id", sa.Integer(), sa.ForeignKey("records.id", ondelete="CASCADE")),
            sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id")),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("due_date", sa.Date()),
            sa.Column("status", sa.String(length=50), nullable=False, server_default="Pending"),
            sa.Column("priority", sa.String(length=50), nullable=False, server_default="Medium"),
            sa.Column("notes", sa.Text()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True)),
        )
        op.create_index("ix_follow_ups_id", "follow_ups", ["id"])
        op.create_index("ix_follow_ups_record_id", "follow_ups", ["record_id"])
        op.create_index("ix_follow_ups_owner_id", "follow_ups", ["owner_id"])

    if "email_logs" not in existing:
        op.create_table(
            "email_logs",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("record_id", sa.Integer(), sa.ForeignKey("records.id", ondelete="SET NULL")),
            sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id")),
            sa.Column("recipient", sa.String(length=255), nullable=False),
            sa.Column("subject", sa.String(length=200), nullable=False),
            sa.Column("body", sa.Text()),
            sa.Column("direction", sa.String(length=20), nullable=False, server_default="Outgoing"),
            sa.Column("status", sa.String(length=20), nullable=False, server_default="Draft"),
            sa.Column("email_date", sa.Date()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True)),
        )
        op.create_index("ix_email_logs_id", "email_logs", ["id"])
        op.create_index("ix_email_logs_record_id", "email_logs", ["record_id"])
        op.create_index("ix_email_logs_owner_id", "email_logs", ["owner_id"])

    if "notifications" not in existing:
        op.create_table(
            "notifications",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("title", sa.String(length=255), nullable=False),
            sa.Column("message", sa.Text(), nullable=False),
            sa.Column("notification_type", sa.String(length=50), nullable=False, server_default="reminder"),
            sa.Column("record_id", sa.String(length=50)),
            sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("read_at", sa.DateTime(timezone=True)),
        )
        op.create_index("ix_notifications_id", "notifications", ["id"])
        op.create_index("ix_notifications_user_id", "notifications", ["user_id"])
        op.create_index("ix_notifications_record_id", "notifications", ["record_id"])

    if "audit_logs" not in existing:
        op.create_table(
            "audit_logs",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("user_name", sa.String(length=100), nullable=False),
            sa.Column("action", sa.String(length=20), nullable=False),
            sa.Column("module", sa.String(length=50), nullable=False),
            sa.Column("entity_id", sa.String(length=100)),
            sa.Column("entity_name", sa.String(length=255)),
            sa.Column("old_data", sa.Text()),
            sa.Column("new_data", sa.Text()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        )
        op.create_index("ix_audit_logs_id", "audit_logs", ["id"])
        op.create_index("ix_audit_logs_user_id", "audit_logs", ["user_id"])
        op.create_index("ix_audit_logs_action", "audit_logs", ["action"])
        op.create_index("ix_audit_logs_module", "audit_logs", ["module"])
        op.create_index("ix_audit_logs_entity_id", "audit_logs", ["entity_id"])
        op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"])


def downgrade() -> None:
    # Deliberately non-destructive: production data must never be dropped by rollback.
    pass
