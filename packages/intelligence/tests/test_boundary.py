"""Unit tests for the pure Python pause-intelligence boundary."""

from __future__ import annotations

import ast
from pathlib import Path

from pause_intelligence import (
    ALLOWLISTED_FEATURES,
    EXCLUDED_FEATURES,
    SCHEMA_VERSION,
    model_ready,
)


def test_allowlist_exact_20_and_no_forbidden_overlap() -> None:
    assert len(ALLOWLISTED_FEATURES) == 20
    assert len(set(ALLOWLISTED_FEATURES)) == 20
    assert set(ALLOWLISTED_FEATURES).isdisjoint(EXCLUDED_FEATURES)
    assert SCHEMA_VERSION == "1.0"
    assert model_ready() is False


def test_no_http_or_db_imports_in_intelligence_package() -> None:
    src_dir = Path(__file__).resolve().parents[1] / "src" / "pause_intelligence"
    forbidden = {"fastapi", "starlette", "uvicorn", "sqlalchemy", "alembic", "httpx"}
    for py_file in src_dir.glob("*.py"):
        tree = ast.parse(py_file.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in forbidden
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in forbidden
