"""Safe ZIP extraction helper for PAUSE Task 01.

Rejects:
- Absolute paths, Windows drive-prefixed paths, UNC paths
- Parent-directory traversal (`..`) and backslash trickery
- Symlinks (Unix mode S_IFLNK)
- Excessive entry count, individual file size, total uncompressed size, or zip-bomb ratio
- Overwriting existing destination files
"""

from __future__ import annotations

import os
import stat
import zipfile
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

DEFAULT_MAX_ENTRIES = 500
DEFAULT_MAX_SINGLE_BYTES = 50 * 1024 * 1024  # 50 MiB
DEFAULT_MAX_TOTAL_BYTES = 200 * 1024 * 1024  # 200 MiB
DEFAULT_MAX_RATIO = 100.0


class UnsafeArchiveError(ValueError):
    """Raised when a ZIP archive violates safety rules."""


@dataclass(frozen=True)
class ExtractionReport:
    extracted_files: list[str]
    total_bytes: int


def _validate_member_name(name: str) -> PurePosixPath:
    if not name or "\x00" in name:
        raise UnsafeArchiveError(f"Empty or NUL-containing archive entry: {name!r}")
    # Reject Windows drive letters, UNC paths, and raw backslashes
    if "\\" in name:
        raise UnsafeArchiveError(f"Backslash path rejected in archive entry: {name!r}")
    if len(name) >= 2 and name[1] == ":":
        raise UnsafeArchiveError(f"Drive-prefixed path rejected: {name!r}")
    if name.startswith("/"):
        raise UnsafeArchiveError(f"Absolute path rejected: {name!r}")

    posix = PurePosixPath(name)
    if posix.is_absolute():
        raise UnsafeArchiveError(f"Absolute path rejected: {name!r}")
    if any(part == ".." for part in posix.parts):
        raise UnsafeArchiveError(f"Path traversal rejected: {name!r}")
    if any(part in ("", ".") for part in posix.parts):
        # Allow trailing slash directories represented as name/
        if not name.endswith("/"):
            raise UnsafeArchiveError(f"Invalid path component in entry: {name!r}")
    return posix


def _is_symlink(info: zipfile.ZipInfo) -> bool:
    # Unix file type bits live in the upper 16 bits of external_attr
    mode = info.external_attr >> 16
    return stat.S_ISLNK(mode)


def safe_extract_zip(
    archive_path: Path,
    dest_dir: Path,
    *,
    max_entries: int = DEFAULT_MAX_ENTRIES,
    max_single_bytes: int = DEFAULT_MAX_SINGLE_BYTES,
    max_total_bytes: int = DEFAULT_MAX_TOTAL_BYTES,
    max_ratio: float = DEFAULT_MAX_RATIO,
    allow_overwrite: bool = False,
) -> ExtractionReport:
    """Validate every entry before extracting anything into dest_dir."""
    if not archive_path.is_file():
        raise FileNotFoundError(f"Archive not found: {archive_path}")

    dest_resolved = dest_dir.resolve()
    extracted: list[str] = []
    total_bytes = 0

    with zipfile.ZipFile(archive_path, "r") as zf:
        infos = zf.infolist()
        if len(infos) > max_entries:
            raise UnsafeArchiveError(
                f"Archive entry count {len(infos)} exceeds limit {max_entries}"
            )

        # Pass 1: validate every entry before creating any file
        planned: list[tuple[zipfile.ZipInfo, Path, str]] = []
        seen_paths: set[str] = set()

        for info in infos:
            if _is_symlink(info):
                raise UnsafeArchiveError(f"Symlink entry rejected: {info.filename!r}")
            posix = _validate_member_name(info.filename)
            if info.is_dir():
                continue

            if info.file_size < 0 or info.file_size > max_single_bytes:
                raise UnsafeArchiveError(
                    f"Entry size {info.file_size} exceeds single-file limit for {info.filename!r}"
                )
            total_bytes += info.file_size
            if total_bytes > max_total_bytes:
                raise UnsafeArchiveError(
                    f"Total uncompressed size exceeds limit {max_total_bytes}"
                )
            if info.compress_size > 0:
                ratio = info.file_size / info.compress_size
                if ratio > max_ratio:
                    raise UnsafeArchiveError(
                        f"Suspicious compression ratio ({ratio:.1f}x) for {info.filename!r}"
                    )
            elif info.file_size > 0:
                raise UnsafeArchiveError(
                    f"Zero compressed size with non-zero payload for {info.filename!r}"
                )

            rel = Path(*posix.parts)
            target = (dest_resolved / rel).resolve()
            if os.path.commonpath([str(dest_resolved), str(target)]) != str(dest_resolved):
                raise UnsafeArchiveError(f"Resolved path escapes destination: {info.filename!r}")
            norm_key = str(target).lower()
            if norm_key in seen_paths:
                raise UnsafeArchiveError(f"Duplicate archive target rejected: {info.filename!r}")
            seen_paths.add(norm_key)

            if target.exists() and not allow_overwrite:
                raise UnsafeArchiveError(f"Refusing to overwrite existing file: {rel.as_posix()}")
            planned.append((info, target, rel.as_posix()))

        # Pass 2: write validated files atomically-per-file
        dest_resolved.mkdir(parents=True, exist_ok=True)
        for info, target, rel_posix in planned:
            target.parent.mkdir(parents=True, exist_ok=True)
            written = 0
            with zf.open(info, "r") as src, open(target, "wb") as dst:
                while True:
                    chunk = src.read(65536)
                    if not chunk:
                        break
                    written += len(chunk)
                    if written > max_single_bytes:
                        raise UnsafeArchiveError(
                            f"Actual extracted bytes exceeded limit for {rel_posix}"
                        )
                    dst.write(chunk)
            extracted.append(rel_posix)

    return ExtractionReport(extracted_files=sorted(extracted), total_bytes=total_bytes)
