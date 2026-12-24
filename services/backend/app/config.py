"""Validated backend settings (fails closed on unsafe production auth config)."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

AppEnv = Literal["development", "test", "staging", "production"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_env: AppEnv = "development"
    database_url: str = "postgresql+psycopg://postgres:postgres@127.0.0.1:54322/postgres"
    supabase_url: str = "http://127.0.0.1:54321"
    supabase_jwt_issuer: str = "http://127.0.0.1:54321/auth/v1"
    supabase_jwt_audience: str = "authenticated"
    supabase_jwks_url: str = "http://127.0.0.1:54321/auth/v1/.well-known/jwks.json"
    # Local dev/test ONLY — explicitly forbidden in staging/production
    allow_local_hs256_auth: bool = False
    supabase_jwt_hs256_secret: str = Field(default="", repr=False)
    # Server-only secrets — never exposed to mobile clients or logs
    supabase_service_role_key: str = Field(default="", repr=False)
    expo_access_token: str = Field(default="", repr=False)
    model_artifact_path: str = ""
    policy_path: str = ""
    cors_allowed_origins: str = "http://127.0.0.1:8081,http://localhost:8081"
    max_amount_paise: int = 9_999_999_999  # Engineering ceiling, NOT a claimed bank/UPI cap

    @model_validator(mode="after")
    def validate_security_invariants(self) -> Settings:
        if self.app_env in ("staging", "production"):
            if self.allow_local_hs256_auth:
                raise ValueError("ALLOW_LOCAL_HS256_AUTH must be false in staging/production.")
            if not self.supabase_jwt_issuer.startswith("https://"):
                raise ValueError("SUPABASE_JWT_ISSUER must use https:// in staging/production.")
            if not self.supabase_jwks_url.startswith("https://"):
                raise ValueError("SUPABASE_JWKS_URL must use https:// in staging/production.")
        if self.allow_local_hs256_auth and len(self.supabase_jwt_hs256_secret) < 16:
            raise ValueError(
                "SUPABASE_JWT_HS256_SECRET must be >= 16 chars when ALLOW_LOCAL_HS256_AUTH=true."
            )
        if self.max_amount_paise <= 0 or self.max_amount_paise > 9_999_999_999_999:
            raise ValueError("max_amount_paise out of safe bounded range.")
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.database_url.startswith("postgresql://"):
            return "postgresql+psycopg://" + self.database_url[len("postgresql://") :]
        if self.database_url.startswith("postgres://"):
            return "postgresql+psycopg://" + self.database_url[len("postgres://") :]
        return self.database_url


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
