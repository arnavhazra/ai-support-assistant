"""add guideline uploaded_by

Revision ID: b7e1c2a9d4f0
Revises: 0d2004104cac
Create Date: 2026-10-30 17:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b7e1c2a9d4f0"
down_revision: Union[str, Sequence[str], None] = "0d2004104cac"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("guidelines") as batch_op:
        batch_op.add_column(sa.Column("uploaded_by", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            "fk_guidelines_uploaded_by_users",
            "users",
            ["uploaded_by"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index("ix_guidelines_uploaded_by", ["uploaded_by"])


def downgrade() -> None:
    with op.batch_alter_table("guidelines") as batch_op:
        batch_op.drop_index("ix_guidelines_uploaded_by")
        batch_op.drop_constraint("fk_guidelines_uploaded_by_users", type_="foreignkey")
        batch_op.drop_column("uploaded_by")
