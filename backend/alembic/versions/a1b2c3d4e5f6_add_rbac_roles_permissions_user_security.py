"""add rbac roles permissions user security

Revision ID: a1b2c3d4e5f6
Revises: 68286b1b2ebd
Create Date: 2026-06-27

"""
from alembic import op
import sqlalchemy as sa
from datetime import datetime, timezone

revision = "a1b2c3d4e5f6"
down_revision = "68286b1b2ebd"
branch_labels = None
depends_on = None


MODULES = [
    "Dashboard", "Products", "Categories", "Customers", "Inquiries",
    "Quotations", "Orders", "Services", "Payments", "Reports",
    "Settings", "Users", "Roles", "Integrations",
]

# Default permissions per system role — business-appropriate defaults
ROLE_PERMISSIONS = {
    "admin": {m: dict(can_view=True, can_create=True, can_edit=True, can_delete=True,
                      can_approve=True, can_export=True, can_print=True, can_share=True)
              for m in MODULES},
    "sales": {
        "Dashboard":  dict(can_view=True),
        "Products":   dict(can_view=True, can_export=True),
        "Categories": dict(can_view=True),
        "Customers":  dict(can_view=True, can_create=True, can_edit=True, can_export=True),
        "Inquiries":  dict(can_view=True, can_create=True, can_edit=True, can_export=True),
        "Quotations": dict(can_view=True, can_create=True, can_edit=True, can_approve=True,
                           can_export=True, can_print=True, can_share=True),
        "Orders":     dict(can_view=True, can_export=True, can_print=True),
        "Payments":   dict(can_view=True, can_export=True),
        "Reports":    dict(can_view=True, can_export=True),
    },
    "engineer": {
        "Dashboard":  dict(can_view=True),
        "Products":   dict(can_view=True),
        "Inquiries":  dict(can_view=True),
        "Orders":     dict(can_view=True),
        "Services":   dict(can_view=True, can_create=True, can_edit=True, can_approve=True,
                           can_export=True, can_print=True),
    },
    "customer": {},  # No admin panel access — customer-facing frontend only
}


def _empty_perms():
    return dict(can_view=False, can_create=False, can_edit=False, can_delete=False,
                can_approve=False, can_export=False, can_print=False, can_share=False)


def upgrade():
    # 1. Add columns to users
    op.add_column("users", sa.Column("department", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("designation", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("manager_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True))
    op.add_column("users", sa.Column("data_scope", sa.String(20), nullable=False, server_default="own"))
    op.add_column("users", sa.Column("last_login", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("failed_login_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("password_changed_at", sa.DateTime(timezone=True), nullable=True))

    # 2. Add columns to audit_logs
    op.add_column("audit_logs", sa.Column("user_agent", sa.String(500), nullable=True))
    op.add_column("audit_logs", sa.Column("session_id", sa.String(64), nullable=True))

    # 3. Create roles table
    op.create_table(
        "roles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(100), nullable=False, unique=True),
        sa.Column("slug", sa.String(100), nullable=False, unique=True),
        sa.Column("description", sa.String(255), nullable=True),
        sa.Column("is_system", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), onupdate=sa.func.now()),
    )

    # 4. Create role_permissions table
    op.create_table(
        "role_permissions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("role_id", sa.Integer(), sa.ForeignKey("roles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("module", sa.String(50), nullable=False),
        sa.Column("can_view", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("can_create", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("can_edit", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("can_delete", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("can_approve", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("can_export", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("can_print", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("can_share", sa.Boolean(), nullable=False, server_default="0"),
        sa.UniqueConstraint("role_id", "module", name="uq_role_module"),
    )

    # 5. Create user_roles table
    op.create_table(
        "user_roles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role_id", sa.Integer(), sa.ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("assigned_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("assigned_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "role_id", name="uq_user_role"),
    )

    # 6. Seed 4 system roles
    roles_table = sa.table(
        "roles",
        sa.column("id", sa.Integer),
        sa.column("name", sa.String),
        sa.column("slug", sa.String),
        sa.column("description", sa.String),
        sa.column("is_system", sa.Boolean),
    )
    system_roles = [
        {"id": 1, "name": "Administrator", "slug": "admin", "description": "Full system access", "is_system": True},
        {"id": 2, "name": "Sales", "slug": "sales", "description": "Sales and quotation management", "is_system": True},
        {"id": 3, "name": "Engineer", "slug": "engineer", "description": "Service and order management", "is_system": True},
        {"id": 4, "name": "Customer", "slug": "customer", "description": "Customer portal access", "is_system": True},
    ]
    op.bulk_insert(roles_table, system_roles)

    # 7. Seed default permissions for each role
    perms_table = sa.table(
        "role_permissions",
        sa.column("role_id", sa.Integer),
        sa.column("module", sa.String),
        sa.column("can_view", sa.Boolean),
        sa.column("can_create", sa.Boolean),
        sa.column("can_edit", sa.Boolean),
        sa.column("can_delete", sa.Boolean),
        sa.column("can_approve", sa.Boolean),
        sa.column("can_export", sa.Boolean),
        sa.column("can_print", sa.Boolean),
        sa.column("can_share", sa.Boolean),
    )
    role_id_map = {"admin": 1, "sales": 2, "engineer": 3, "customer": 4}
    perm_rows = []
    for role_slug, module_perms in ROLE_PERMISSIONS.items():
        role_id = role_id_map[role_slug]
        for module in MODULES:
            base = _empty_perms()
            base.update(module_perms.get(module, {}))
            perm_rows.append({"role_id": role_id, "module": module, **base})
    op.bulk_insert(perms_table, perm_rows)


def downgrade():
    op.drop_table("user_roles")
    op.drop_table("role_permissions")
    op.drop_table("roles")
    op.drop_column("audit_logs", "session_id")
    op.drop_column("audit_logs", "user_agent")
    op.drop_column("users", "password_changed_at")
    op.drop_column("users", "locked_until")
    op.drop_column("users", "failed_login_count")
    op.drop_column("users", "last_login")
    op.drop_column("users", "data_scope")
    op.drop_column("users", "manager_id")
    op.drop_column("users", "designation")
    op.drop_column("users", "department")
