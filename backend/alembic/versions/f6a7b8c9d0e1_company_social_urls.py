"""company_social_urls

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-06-28 14:00:00.000000

Adds facebook_url, instagram_url, youtube_url to company_settings.
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'f6a7b8c9d0e1'
down_revision: Union[str, None] = ('d1b2c3e4f5a6', 'e5f6a7b8c9d0')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('company_settings', sa.Column('facebook_url', sa.String(length=500), nullable=True))
    op.add_column('company_settings', sa.Column('instagram_url', sa.String(length=500), nullable=True))
    op.add_column('company_settings', sa.Column('youtube_url', sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column('company_settings', 'youtube_url')
    op.drop_column('company_settings', 'instagram_url')
    op.drop_column('company_settings', 'facebook_url')
