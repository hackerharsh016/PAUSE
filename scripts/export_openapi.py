"""Export deterministic OpenAPI JSON from FastAPI & check drift in CI."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "backend"))

from app.main import create_app  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Export or verify packages/contracts/openapi.json")
    parser.add_argument(
        "--output",
        type=Path,
        default=ROOT / "packages" / "contracts" / "openapi.json",
    )
    parser.add_argument("--check", action="store_true", help="Fail if committed schema drifts.")
    args = parser.parse_args()

    app = create_app()
    schema = app.openapi()
    rendered = json.dumps(schema, indent=2, sort_keys=True) + "\n"

    if args.check:
        if not args.output.is_file():
            print(f"DRIFT: {args.output} does not exist.", file=sys.stderr)
            return 1
        existing = args.output.read_text(encoding="utf-8")
        if existing != rendered:
            print(f"DRIFT: {args.output} differs from FastAPI OpenAPI schema.", file=sys.stderr)
            return 1
        print(f"OK: {args.output} matches FastAPI OpenAPI schema.")
        return 0

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(rendered, encoding="utf-8")
    print(f"Wrote OpenAPI schema -> {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
