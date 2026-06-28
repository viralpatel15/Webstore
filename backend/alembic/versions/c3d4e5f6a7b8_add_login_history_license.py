"""add login_history table and license columns on company_settings

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-06-27

"""
from alembic import op
import sqlalchemy as sa

revision = "c3d4e5f6a7b8"
down_revision = "b2c3d4e5f6a7"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "login_history",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("logged_in_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("logged_out_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("ip_address", sa.String(45), nullable=True),
        sa.Column("user_agent", sa.String(500), nullable=True),
        sa.Column("session_id", sa.String(64), nullable=True),
        sa.Column("is_failed", sa.Boolean(), nullable=False, server_default="0"),
    )
    op.create_index("ix_login_history_user_id", "login_history", ["user_id"])
    op.create_index("ix_login_history_logged_in_at", "login_history", ["logged_in_at"])

    op.add_column("company_settings", sa.Column("license_tier", sa.String(20), nullable=False, server_default="starter"))
    op.add_column("company_settings", sa.Column("max_staff_users", sa.Integer(), nullable=False, server_default="5"))


def downgrade():
    op.drop_column("company_settings", "max_staff_users")
    op.drop_column("company_settings", "license_tier")
    op.drop_index("ix_login_history_logged_in_at", table_name="login_history")
    op.drop_index("ix_login_history_user_id", table_name="login_history")
    op.drop_table("login_history")
