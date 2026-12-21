"""User accounts (email + password) and refresh tokens.

Additive and data-preserving:
- users.display_name is renamed to full_name (values kept);
- email / hashed_password are new nullable columns, so existing guest rows stay valid;
- currency / is_active get server defaults, so existing rows are filled with INR / true;
- token_hash (old guest tokens) becomes nullable and is left in place.

Revision ID: 0002_user_accounts
Revises: 0001_users_and_savings_goals
"""
import sqlalchemy as sa
from alembic import op

revision = "0002_user_accounts"
down_revision = "0001_users_and_savings_goals"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("users", "display_name", new_column_name="full_name", existing_type=sa.String(80), type_=sa.String(120), existing_nullable=False)
    op.alter_column("users", "full_name", server_default=None)
    op.add_column("users", sa.Column("email", sa.String(254), nullable=True))
    op.add_column("users", sa.Column("hashed_password", sa.String(255), nullable=True))
    op.add_column("users", sa.Column("currency", sa.String(3), nullable=False, server_default="INR"))
    op.add_column("users", sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.alter_column("users", "token_hash", existing_type=sa.String(64), nullable=True)
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_check_constraint("ck_users_email_lowercase", "users", "email = lower(email)")

    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("persistent", sa.Boolean(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_refresh_tokens_user_id", table_name="refresh_tokens")
    op.drop_table("refresh_tokens")
    # Accounts created after 0002 have no guest token; give them a unique placeholder so the row survives.
    op.execute("UPDATE users SET token_hash = md5(id::text) WHERE token_hash IS NULL")
    op.alter_column("users", "token_hash", existing_type=sa.String(64), nullable=False)
    op.drop_constraint("ck_users_email_lowercase", "users", type_="check")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_column("users", "is_active")
    op.drop_column("users", "currency")
    op.drop_column("users", "hashed_password")
    op.drop_column("users", "email")
    op.alter_column("users", "full_name", new_column_name="display_name", existing_type=sa.String(120), type_=sa.String(80),
                    existing_nullable=False, server_default="Guest")
