"""order_enum_updates

Revision ID: d1b2c3e4f5a6
Revises: c9aa1fe2db48
Create Date: 2026-06-28 11:25:00.000000

Expands order status and payment_status enums to support new workflow values.
"""
from typing import Sequence, Union
from alembic import op

revision: str = 'd1b2c3e4f5a6'
down_revision: Union[str, None] = 'c9aa1fe2db48'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Expand order status enum to add packed, completed
    op.execute(
        "ALTER TABLE orders MODIFY COLUMN status "
        "ENUM('pending','confirmed','processing','packed','shipped','delivered','completed','cancelled','refunded') "
        "NOT NULL DEFAULT 'pending'"
    )
    # Step 1: expand payment_status to include ALL old + new values so UPDATE doesn't fail
    op.execute(
        "ALTER TABLE orders MODIFY COLUMN payment_status "
        "ENUM('unpaid','paid','partial','refunded','pending','partially_paid','failed','partially_refunded') "
        "NOT NULL DEFAULT 'unpaid'"
    )
    # Step 2: migrate old values to new values
    op.execute("UPDATE orders SET payment_status = 'pending' WHERE payment_status = 'unpaid'")
    op.execute("UPDATE orders SET payment_status = 'partially_paid' WHERE payment_status = 'partial'")
    # Step 3: drop old values from enum
    op.execute(
        "ALTER TABLE orders MODIFY COLUMN payment_status "
        "ENUM('pending','partially_paid','paid','failed','refunded','partially_refunded') "
        "NOT NULL DEFAULT 'pending'"
    )


def downgrade() -> None:
    op.execute("UPDATE orders SET payment_status = 'pending' WHERE payment_status NOT IN ('unpaid','paid','partial','refunded')")
    op.execute("UPDATE orders SET payment_status = 'unpaid' WHERE payment_status = 'pending'")
    op.execute("UPDATE orders SET payment_status = 'partial' WHERE payment_status = 'partially_paid'")
    op.execute(
        "ALTER TABLE orders MODIFY COLUMN payment_status "
        "ENUM('unpaid','paid','partial','refunded') NOT NULL DEFAULT 'unpaid'"
    )
    op.execute(
        "ALTER TABLE orders MODIFY COLUMN status "
        "ENUM('pending','confirmed','processing','shipped','delivered','cancelled','refunded') "
        "NOT NULL DEFAULT 'pending'"
    )
