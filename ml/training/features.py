"""Canonical 20-feature schema & train-only sklearn preprocessing builder (Task 05)."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from pause_intelligence import ALLOWLISTED_FEATURES, EXCLUDED_FEATURES
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

TARGET_COLUMN = "is_suspicious"
CATEGORICAL_FEATURES: tuple[str, ...] = ("payment_purpose", "payment_source")
NUMERIC_FEATURES: tuple[str, ...] = tuple(
    f for f in ALLOWLISTED_FEATURES if f not in CATEGORICAL_FEATURES
)
FORBIDDEN_INPUT_COLUMNS: frozenset[str] = EXCLUDED_FEATURES | {TARGET_COLUMN}


def extract_allowlisted_frame(df: pd.DataFrame) -> pd.DataFrame:
    """Strictly select the exact 20 allowlisted predictor columns in canonical order.

    Refuses missing columns and silently ignores metadata only when explicitly slicing raw CSVs
    via `select_from_raw_dataset`; use `reject_forbidden_columns` for inference dicts.
    """
    missing = [c for c in ALLOWLISTED_FEATURES if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required allowlisted feature columns: {missing}")

    out = df.loc[:, list(ALLOWLISTED_FEATURES)].copy()
    for col in NUMERIC_FEATURES:
        out[col] = pd.to_numeric(out[col], errors="coerce").astype(np.float64)
    for col in CATEGORICAL_FEATURES:
        out[col] = out[col].where(out[col].notna(), "unknown").astype(str)
        out[col] = out[col].replace({"": "unknown", "None": "unknown", "nan": "unknown"})
    return out


def validate_inference_features(features: dict[str, Any]) -> pd.DataFrame:
    """Validate a single inference feature payload (rejects any forbidden or unknown keys)."""
    keys = set(features.keys())
    forbidden_hit = keys & FORBIDDEN_INPUT_COLUMNS
    if forbidden_hit:
        raise ValueError(f"Forbidden columns rejected at inference: {sorted(forbidden_hit)}")
    extra = keys - set(ALLOWLISTED_FEATURES)
    if extra:
        raise ValueError(f"Unknown columns rejected at inference: {sorted(extra)}")
    missing = set(ALLOWLISTED_FEATURES) - keys
    if missing:
        raise ValueError(f"Missing allowlisted columns at inference: {sorted(missing)}")

    row = {col: [features[col]] for col in ALLOWLISTED_FEATURES}
    return extract_allowlisted_frame(pd.DataFrame(row))


def build_preprocessor(*, scale_numeric: bool = False) -> ColumnTransformer:
    """Build train-only ColumnTransformer with missingness indicators and unknown OHE handling."""
    num_steps: list[tuple[str, Any]] = [
        ("imputer", SimpleImputer(strategy="median", add_indicator=True)),
    ]
    if scale_numeric:
        num_steps.append(("scaler", StandardScaler()))

    cat_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="constant", fill_value="unknown")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )

    return ColumnTransformer(
        transformers=[
            ("num", Pipeline(steps=num_steps), list(NUMERIC_FEATURES)),
            ("cat", cat_pipeline, list(CATEGORICAL_FEATURES)),
        ],
        remainder="drop",
    )


def mask_purpose_unknown(X: pd.DataFrame) -> pd.DataFrame:
    """Return a copy with payment_purpose masked to 'unknown' (first-Pay simulation)."""
    masked = X.copy()
    masked["payment_purpose"] = "unknown"
    return masked
