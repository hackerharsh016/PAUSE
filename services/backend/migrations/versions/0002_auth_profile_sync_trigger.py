"""Auto-sync Supabase auth.users -> public.profiles on signup & backfill.

Revision ID: 0002_auth_profile_sync_trigger
Revises: 0001_initial_schema_rls
Create Date: 2026-12-25
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "0002_auth_profile_sync_trigger"
down_revision: str | None = "0001_initial_schema_rls"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Create auth.users trigger & backfill strictly on Supabase Postgres where auth.users exists.
    op.execute(
        """
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'auth' AND table_name = 'users'
          ) THEN
            EXECUTE $fn$
              CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
              RETURNS trigger
              LANGUAGE plpgsql
              SECURITY DEFINER
              SET search_path = public
              AS $body$
              BEGIN
                INSERT INTO public.profiles (user_id, locale, status)
                VALUES (NEW.id, 'en-IN', 'active')
                ON CONFLICT (user_id) DO NOTHING;
                RETURN NEW;
              END;
              $body$;
            $fn$;

            DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
            CREATE TRIGGER on_auth_user_created
              AFTER INSERT ON auth.users
              FOR EACH ROW
              EXECUTE FUNCTION public.handle_new_auth_user();

            INSERT INTO public.profiles (user_id, locale, status)
            SELECT id, 'en-IN', 'active'
            FROM auth.users
            ON CONFLICT (user_id) DO NOTHING;
          END IF;
        END $$;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'auth' AND table_name = 'users'
          ) THEN
            DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
            DROP FUNCTION IF EXISTS public.handle_new_auth_user();
          END IF;
        END $$;
        """
    )
