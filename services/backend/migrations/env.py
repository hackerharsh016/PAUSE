"""Alembic environment (single coordinated migration chain including RLS)."""

from __future__ import annotations

import os
from logging.config import fileConfig

from alembic import context
from app.db import models as _models  # noqa: F401  (register all tables on metadata)
from app.db.base import Base
from sqlalchemy import engine_from_config, pool

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Allow explicit DATABASE_URL override (never hardcode remote credentials)
env_db_url = os.environ.get("DATABASE_URL")
if env_db_url:
    if env_db_url.startswith("postgresql://"):
        env_db_url = "postgresql+psycopg://" + env_db_url[len("postgresql://") :]
    elif env_db_url.startswith("postgres://"):
        env_db_url = "postgresql+psycopg://" + env_db_url[len("postgres://") :]
    # Escape '%' for configparser interpolation safety
    config.set_main_option("sqlalchemy.url", env_db_url.replace("%", "%%"))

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
