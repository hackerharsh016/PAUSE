"""Trusted local joblib model loader with mandatory SHA-256 checksum verification."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from pause_intelligence.contracts import ALLOWLISTED_FEATURES


@dataclass(frozen=True)
class LoadedModelBundle:
    pipeline: Any | None
    model_version: str | None
    sha256: str | None
    error: str | None = None

    @property
    def ready(self) -> bool:
        return self.pipeline is not None and self.error is None


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_trusted_model(
    artifacts_dir: Path,
    model_filename: str = "pause_model_v1.joblib",
) -> LoadedModelBundle:
    """Load ONLY a locally checksum-verified trusted joblib artefact.

    Never downloads remote models and never loads tampered/unverified files.
    """
    model_path = artifacts_dir / model_filename
    manifest_path = artifacts_dir / "sha256_manifest.json"
    meta_path = artifacts_dir / "model_metadata.json"

    if not model_path.is_file() or not manifest_path.is_file():
        return LoadedModelBundle(pipeline=None, model_version=None, sha256=None, error="artifact_or_manifest_missing")

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return LoadedModelBundle(pipeline=None, model_version=None, sha256=None, error="manifest_unreadable")

    expected_sha = manifest.get(model_filename)
    if not expected_sha or not isinstance(expected_sha, str):
        return LoadedModelBundle(pipeline=None, model_version=None, sha256=None, error="model_missing_from_manifest")

    actual_sha = _sha256_file(model_path)
    if actual_sha != expected_sha:
        return LoadedModelBundle(pipeline=None, model_version=None, sha256=actual_sha, error="checksum_mismatch")

    model_version: str | None = None
    if meta_path.is_file():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            if tuple(meta.get("feature_order", ())) != ALLOWLISTED_FEATURES:
                return LoadedModelBundle(pipeline=None, model_version=None, sha256=actual_sha, error="feature_schema_mismatch")
            model_version = str(meta.get("model_version", "unknown"))
        except (OSError, json.JSONDecodeError):
            return LoadedModelBundle(pipeline=None, model_version=None, sha256=actual_sha, error="metadata_unreadable")

    try:
        import joblib

        pipe = joblib.load(model_path)
    except Exception as exc:  # pragma: no cover - defensive runtime guard
        return LoadedModelBundle(
            pipeline=None,
            model_version=model_version,
            sha256=actual_sha,
            error=f"load_failed:{type(exc).__name__}",
        )

    return LoadedModelBundle(pipeline=pipe, model_version=model_version, sha256=actual_sha, error=None)
