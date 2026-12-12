"""Alembic migration environment placeholder for the RED test phase."""

from alembic import context

config = context.config
target_metadata = None


def run_migrations_offline() -> None:
    """Run migrations in offline mode."""
    raise NotImplementedError("Offline Alembic migrations have not been implemented yet.")


def run_migrations_online() -> None:
    """Run migrations in online mode."""
    raise NotImplementedError("Online Alembic migrations have not been implemented yet.")


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
