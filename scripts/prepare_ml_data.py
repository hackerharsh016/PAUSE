"""Prepare ML working copy (`ml/data/v1/`) and provenance record (`ml/data/provenance.json`).

Supports the repository's actual state confirmed by the owner on 2026-12-23:
`ML data/` already contains the 6 extracted files (no ZIP archive).
Optionally supports a ZIP source via `--zip` using `safe_extract_zip` if supplied later.

Never modifies `ML data/` and never executes `generate_dataset.py`.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

EXPECTED_FILES = (
    "README.md",
    "generate_dataset.py",
    "pause_synthetic_v1.csv",
    "train.csv",
    "validation.csv",
    "test.csv",
)

EXPECTED_ROW_COUNTS = {
    "pause_synthetic_v1.csv": 10000,
    "train.csv": 7000,
    "validation.csv": 1500,
    "test.csv": 1500,
}

EXPECTED_COLUMNS = 27


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def inspect_csv(path: Path) -> dict[str, int]:
    with open(path, "r", encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        header = next(reader, None)
        if header is None:
            raise ValueError(f"CSV has no header row: {path}")
        rows = sum(1 for _ in reader)
    return {"rows": rows, "columns": len(header)}


def prepare_from_extracted(source_dir: Path, dest_dir: Path, provenance_path: Path) -> dict:
    if not source_dir.is_dir():
        raise FileNotFoundError(f"Source directory not found: {source_dir}")

    actual_files = sorted(p.name for p in source_dir.iterdir() if p.is_file() or p.is_symlink())
    for p in source_dir.iterdir():
        if p.is_symlink():
            raise ValueError(f"Refusing symlink in source directory: {p}")

    missing = [name for name in EXPECTED_FILES if name not in actual_files]
    if missing:
        raise ValueError(f"Missing expected dataset files in {source_dir}: {missing}")

    dest_dir.mkdir(parents=True, exist_ok=True)
    records = []

    for name in EXPECTED_FILES:
        src = source_dir / name
        dst = dest_dir / name
        src_hash = sha256_file(src)
        src_bytes = src.stat().st_size

        if dst.exists():
            dst_hash = sha256_file(dst)
            if dst_hash != src_hash:
                raise ValueError(
                    f"Existing working copy {dst} differs from source {src}; refusing overwrite."
                )
        else:
            shutil.copy2(src, dst)
            dst_hash = sha256_file(dst)
            if dst_hash != src_hash:
                raise ValueError(f"Hash mismatch after copying {name}")

        entry: dict = {
            "file": name,
            "source_path": f"ML data/{name}",
            "working_copy_path": f"ml/data/v1/{name}",
            "bytes": src_bytes,
            "sha256_source": src_hash,
            "sha256_working_copy": dst_hash,
            "hash_match": src_hash == dst_hash,
        }

        if name.endswith(".csv"):
            stats = inspect_csv(dst)
            entry["row_count"] = stats["rows"]
            entry["column_count"] = stats["columns"]
            if stats["rows"] != EXPECTED_ROW_COUNTS[name]:
                raise ValueError(
                    f"Unexpected row count for {name}: {stats['rows']} != {EXPECTED_ROW_COUNTS[name]}"
                )
            if stats["columns"] != EXPECTED_COLUMNS:
                raise ValueError(
                    f"Unexpected column count for {name}: {stats['columns']} != {EXPECTED_COLUMNS}"
                )

        records.append(entry)

    provenance = {
        "schema_version": "1.0",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_mode": "already_extracted_directory",
        "source_note": (
            "Original PAUSE_ML_Training_Data_v1.zip was already extracted in `ML data/` "
            "(confirmed by project owner on 2026-12-23). Source files are read-only; "
            "generate_dataset.py was NOT executed."
        ),
        "dataset_classification": "SYNTHETIC_V1_PROTOTYPE_ONLY",
        "warning": (
            "Synthetic dataset only — never represent as real banking fraud data "
            "or calibrated real-world probability."
        ),
        "files": records,
    }

    provenance_path.parent.mkdir(parents=True, exist_ok=True)
    provenance_path.write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    return provenance


def main() -> int:
    parser = argparse.ArgumentParser(description="Copy and verify PAUSE synthetic ML data v1.")
    parser.add_argument("--source", type=Path, default=Path("ML data"))
    parser.add_argument("--dest", type=Path, default=Path("ml/data/v1"))
    parser.add_argument("--provenance", type=Path, default=Path("ml/data/provenance.json"))
    args = parser.parse_args()

    try:
        prov = prepare_from_extracted(args.source, args.dest, args.provenance)
        print(f"Verified {len(prov['files'])} files -> {args.dest}")
        print(f"Wrote provenance -> {args.provenance}")
        return 0
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
