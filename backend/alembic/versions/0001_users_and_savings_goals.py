"""Create users and savings_goals tables.

Purely additive: creates two new tables and one enum type; touches no existing data.

Revision ID: 0001_users_and_savings_goals
Revises:
Create Date: 2026-12-08
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_users_and_savings_goals"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

goal_status = postgresql.ENUM("ACTIVE", "PAUSED", "REACHED", name="goal_status", create_type=False)


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("display_name", sa.String(80), nullable=False, server_default="Guest"),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_users_token_hash", "users", ["token_hash"], unique=True)

    goal_status.create(op.get_bind(), checkfirst=True)
    op.create_table(
        "savings_goals",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("target_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("saved_amount", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("target_date", sa.Date(), nullable=False),
        sa.Column("color", sa.String(7), nullable=False),
        sa.Column("icon", sa.String(32), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("status", goal_status, nullable=False, server_default="ACTIVE"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("target_amount > 0", name="ck_savings_goals_target_positive"),
        sa.CheckConstraint("saved_amount >= 0", name="ck_savings_goals_saved_non_negative"),
        sa.CheckConstraint("saved_amount <= target_amount", name="ck_savings_goals_saved_le_target"),
    )
    op.create_index("ix_savings_goals_user_status", "savings_goals", ["user_id", "status"])


def downgrade() -> None:
    op.drop_index("ix_savings_goals_user_status", table_name="savings_goals")
    op.drop_table("savings_goals")
    goal_status.drop(op.get_bind(), checkfirst=True)
    op.drop_index("ix_users_token_hash", table_name="users")
    op.drop_table("users")
