"""order_management_enhancements

Revision ID: c9aa1fe2db48
Revises: 038f41a1f600
Create Date: 2026-06-28 11:21:29.762641

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

revision: str = 'c9aa1fe2db48'
down_revision: Union[str, None] = '038f41a1f600'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('orders', sa.Column('confirmed_by', sa.Integer(), nullable=True))
    op.add_column('orders', sa.Column('packed_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('orders', sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('orders', sa.Column('cancelled_by', sa.Integer(), nullable=True))
    op.add_column('orders', sa.Column('cancellation_reason', sa.String(length=500), nullable=True))
    op.add_column('orders', sa.Column('courier_company', sa.String(length=100), nullable=True))
    op.add_column('orders', sa.Column('shipping_date', sa.DateTime(timezone=True), nullable=True))
    op.add_column('orders', sa.Column('expected_delivery_date', sa.DateTime(timezone=True), nullable=True))
    op.add_column('orders', sa.Column('payment_method', sa.String(length=100), nullable=True))
    op.add_column('orders', sa.Column('payment_reference', sa.String(length=200), nullable=True))
    op.add_column('orders', sa.Column('payment_date', sa.DateTime(timezone=True), nullable=True))
    op.add_column('orders', sa.Column('transaction_id', sa.String(length=200), nullable=True))
    op.add_column('orders', sa.Column('amount_paid', sa.Numeric(precision=12, scale=2), nullable=False, server_default='0'))
    op.add_column('orders', sa.Column('refund_amount', sa.Numeric(precision=12, scale=2), nullable=False, server_default='0'))
    op.add_column('orders', sa.Column('refund_date', sa.DateTime(timezone=True), nullable=True))
    op.add_column('orders', sa.Column('refund_reference', sa.String(length=200), nullable=True))
    op.add_column('orders', sa.Column('internal_notes', sa.Text(), nullable=True))
    op.create_foreign_key(None, 'orders', 'users', ['confirmed_by'], ['id'])
    op.create_foreign_key(None, 'orders', 'users', ['cancelled_by'], ['id'])


def downgrade() -> None:
    op.drop_constraint(None, 'orders', type_='foreignkey')
    op.drop_constraint(None, 'orders', type_='foreignkey')
    op.drop_column('orders', 'internal_notes')
    op.drop_column('orders', 'refund_reference')
    op.drop_column('orders', 'refund_date')
    op.drop_column('orders', 'refund_amount')
    op.drop_column('orders', 'amount_paid')
    op.drop_column('orders', 'transaction_id')
    op.drop_column('orders', 'payment_date')
    op.drop_column('orders', 'payment_reference')
    op.drop_column('orders', 'payment_method')
    op.drop_column('orders', 'expected_delivery_date')
    op.drop_column('orders', 'shipping_date')
    op.drop_column('orders', 'courier_company')
    op.drop_column('orders', 'cancellation_reason')
    op.drop_column('orders', 'cancelled_by')
    op.drop_column('orders', 'completed_at')
    op.drop_column('orders', 'packed_at')
    op.drop_column('orders', 'confirmed_by')
