"""followup_polymorphic_link

Revision ID: 038f41a1f600
Revises: e5f6a7b8c9d0
Create Date: 2026-06-28 10:48:14.408021

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

revision: str = '038f41a1f600'
down_revision: Union[str, None] = 'e5f6a7b8c9d0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('follow_ups', sa.Column('linked_type', sa.String(length=50), nullable=True))
    op.add_column('follow_ups', sa.Column('linked_id', sa.Integer(), nullable=True))
    op.alter_column('follow_ups', 'quotation_id',
               existing_type=mysql.INTEGER(display_width=11),
               nullable=True)


def downgrade() -> None:
    op.alter_column('follow_ups', 'quotation_id',
               existing_type=mysql.INTEGER(display_width=11),
               nullable=False)
    op.drop_column('follow_ups', 'linked_id')
    op.drop_column('follow_ups', 'linked_type')
