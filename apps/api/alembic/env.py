from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.core.config import settings
from app.db.base import Base  # noqa: F401 - registers all ORM models

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

import os

# Prefer explicit DATABASE_SYNC_URL env var; otherwise derive from DATABASE_URL
env_sync = os.getenv("DATABASE_SYNC_URL")
env_async = os.getenv("DATABASE_URL")
if env_sync:
    sync_url = env_sync
elif env_async:
    sync_url = env_async.replace("+asyncpg", "").replace("+aiosqlite", "")
else:
    sync_url = settings.DATABASE_SYNC_URL or settings.DATABASE_URL.replace(
        "+asyncpg", ""
    ).replace("+aiosqlite", "")
config.set_main_option("sqlalchemy.url", sync_url)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
