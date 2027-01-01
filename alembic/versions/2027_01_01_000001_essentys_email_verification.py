"""Add ESSENTYS registration profile fields and email verification state."""

from alembic import op
import sqlalchemy as sa

revision = "2027_01_01_000001"
down_revision = "2026_11_21_000003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users", sa.Column("first_name", sa.String(length=100), nullable=True)
    )
    op.add_column(
        "users", sa.Column("last_name", sa.String(length=100), nullable=True)
    )
    op.add_column(
        "users", sa.Column("job_title", sa.String(length=150), nullable=True)
    )
    op.add_column(
        "users",
        sa.Column("email_verified_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "users",
        sa.Column(
            "email_verification_token_hash", sa.String(length=64), nullable=True
        ),
    )
    op.add_column(
        "users",
        sa.Column(
            "email_verification_expires_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "email_verification_expires_at")
    op.drop_column("users", "email_verification_token_hash")
    op.drop_column("users", "email_verified_at")
    op.drop_column("users", "job_title")
    op.drop_column("users", "last_name")
    op.drop_column("users", "first_name")
