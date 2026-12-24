"""Strict Supabase Auth JWT verification (signature, alg, iss, aud, exp, sub UUID).

Security invariants:
- NEVER decodes JWTs without signature verification.
- Explicitly allowlists asymmetric RS256/ES256 via JWKS (HS256 allowed ONLY when
  `APP_ENV` is development/test AND `ALLOW_LOCAL_HS256_AUTH=true`).
- Rejects `alg: none`, wrong issuer, wrong audience, expired tokens, and invalid UUID `sub`.
- Supports dependency injection of a verifier for isolated pytest tests (never a live bypass).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Protocol

import jwt
from fastapi import Depends, Header
from jwt import PyJWKClient

from app.config import Settings, get_settings
from app.errors import PauseApiError


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: uuid.UUID
    role: str
    issuer: str


class JwtVerifier(Protocol):
    def verify(self, token: str) -> AuthenticatedUser: ...


_JWKS_CLIENTS: dict[str, PyJWKClient] = {}


def _get_shared_jwks_client(url: str) -> PyJWKClient:
    client = _JWKS_CLIENTS.get(url)
    if client is None:
        client = PyJWKClient(url, cache_keys=True, lifespan=300)
        _JWKS_CLIENTS[url] = client
    return client


class SupabaseJwtVerifier:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def _get_jwks_client(self) -> PyJWKClient:
        return _get_shared_jwks_client(self._settings.supabase_jwks_url)

    def verify(self, token: str) -> AuthenticatedUser:
        if not token or token.count(".") != 2:
            raise PauseApiError(
                status_code=401,
                code="INVALID_TOKEN",
                message="Malformed authentication token.",
            )

        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise PauseApiError(
                status_code=401,
                code="INVALID_TOKEN",
                message="Unable to parse token header.",
            ) from exc

        alg = str(header.get("alg", ""))
        allowed_asymmetric = ("RS256", "ES256")
        use_local_hs256 = (
            self._settings.allow_local_hs256_auth
            and self._settings.app_env in ("development", "test")
        )

        if alg in allowed_asymmetric:
            try:
                signing_key = self._get_jwks_client().get_signing_key_from_jwt(token).key
                algorithms = [alg]
            except Exception as exc:
                raise PauseApiError(
                    status_code=401,
                    code="INVALID_TOKEN",
                    message="Unable to verify token signing key.",
                ) from exc
        elif alg == "HS256" and use_local_hs256:
            signing_key = self._settings.supabase_jwt_hs256_secret
            algorithms = ["HS256"]
        else:
            raise PauseApiError(
                status_code=401,
                code="UNSUPPORTED_ALGORITHM",
                message="Authentication token algorithm is not permitted.",
            )

        try:
            claims = jwt.decode(
                token,
                signing_key,
                algorithms=algorithms,
                audience=self._settings.supabase_jwt_audience,
                issuer=self._settings.supabase_jwt_issuer,
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
        except jwt.ExpiredSignatureError as exc:
            raise PauseApiError(
                status_code=401,
                code="TOKEN_EXPIRED",
                message="Authentication token has expired.",
            ) from exc
        except jwt.PyJWTError as exc:
            raise PauseApiError(
                status_code=401,
                code="INVALID_TOKEN",
                message="Authentication token verification failed.",
            ) from exc

        try:
            user_id = uuid.UUID(str(claims["sub"]))
        except ValueError as exc:
            raise PauseApiError(
                status_code=401,
                code="INVALID_TOKEN",
                message="Token subject must be a valid UUID.",
            ) from exc

        return AuthenticatedUser(
            user_id=user_id,
            role=str(claims.get("role", "authenticated")),
            issuer=str(claims["iss"]),
        )


def get_jwt_verifier(settings: Settings = Depends(get_settings)) -> JwtVerifier:
    return SupabaseJwtVerifier(settings)


def get_current_user(
    authorization: str | None = Header(default=None),
    verifier: JwtVerifier = Depends(get_jwt_verifier),
) -> AuthenticatedUser:
    if not authorization or not authorization.startswith("Bearer "):
        raise PauseApiError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Bearer authentication token required.",
        )
    token = authorization[len("Bearer ") :].strip()
    if not token:
        raise PauseApiError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Bearer authentication token required.",
        )
    return verifier.verify(token)
