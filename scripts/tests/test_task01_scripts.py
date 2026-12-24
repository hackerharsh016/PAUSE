"""Unit tests for Task 01 intake/extraction scripts."""

from __future__ import annotations

import json
import stat
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from build_ui_manifest import build_manifest  # noqa: E402
from safe_extract import UnsafeArchiveError, safe_extract_zip  # noqa: E402


class TestSafeExtractZip(unittest.TestCase):
    def _make_zip(self, path: Path, entries: list[tuple[str, bytes, int | None]]) -> Path:
        with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for name, payload, mode in entries:
                info = zipfile.ZipInfo(name)
                if mode is not None:
                    info.external_attr = mode << 16
                zf.writestr(info, payload)
        return path

    def test_valid_zip_extracts_cleanly(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            z = self._make_zip(tmp / "ok.zip", [("sub/hello.txt", b"hello pause", 0o100644)])
            dest = tmp / "out"
            report = safe_extract_zip(z, dest)
            self.assertEqual(report.extracted_files, ["sub/hello.txt"])
            self.assertEqual((dest / "sub" / "hello.txt").read_bytes(), b"hello pause")

    def test_rejects_parent_traversal(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            z = self._make_zip(tmp / "evil.zip", [("../escape.txt", b"nope", 0o100644)])
            with self.assertRaises(UnsafeArchiveError):
                safe_extract_zip(z, tmp / "out")
            self.assertFalse((tmp / "escape.txt").exists())

    def test_rejects_absolute_posix_path(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            z = self._make_zip(tmp / "abs.zip", [("/etc/passwd", b"nope", 0o100644)])
            with self.assertRaises(UnsafeArchiveError):
                safe_extract_zip(z, tmp / "out")

    def test_rejects_windows_drive_and_backslash(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            z1 = self._make_zip(tmp / "drive.zip", [("C:/temp/x.txt", b"nope", 0o100644)])
            with self.assertRaises(UnsafeArchiveError):
                safe_extract_zip(z1, tmp / "out1")
            z2 = self._make_zip(tmp / "bs.zip", [("sub\\..\\x.txt", b"nope", 0o100644)])
            with self.assertRaises(UnsafeArchiveError):
                safe_extract_zip(z2, tmp / "out2")

    def test_rejects_symlink_entry(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            z = self._make_zip(
                tmp / "sym.zip",
                [("link.txt", b"/etc/passwd", stat.S_IFLNK | 0o777)],
            )
            with self.assertRaises(UnsafeArchiveError):
                safe_extract_zip(z, tmp / "out")

    def test_rejects_overwrite_by_default(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            dest = tmp / "out"
            dest.mkdir()
            (dest / "hello.txt").write_bytes(b"original")
            z = self._make_zip(tmp / "dup.zip", [("hello.txt", b"new", 0o100644)])
            with self.assertRaises(UnsafeArchiveError):
                safe_extract_zip(z, dest)
            self.assertEqual((dest / "hello.txt").read_bytes(), b"original")

    def test_rejects_entry_count_limit(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            z = self._make_zip(
                tmp / "many.zip",
                [(f"f{i}.txt", b"x", 0o100644) for i in range(5)],
            )
            with self.assertRaises(UnsafeArchiveError):
                safe_extract_zip(z, tmp / "out", max_entries=3)


class TestRepoManifestAndProvenance(unittest.TestCase):
    def test_ui_manifest_covers_all_66_screens(self) -> None:
        manifest_path = ROOT / "docs" / "ui-manifest.json"
        self.assertTrue(manifest_path.is_file(), "docs/ui-manifest.json missing")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        self.assertEqual(len(manifest), 66)
        ids = [item["screen_id"] for item in manifest]
        self.assertEqual(ids, [f"{i:02d}" for i in range(1, 67)])
        missing = [item["screen_id"] for item in manifest if item["status"] == "missing"]
        self.assertEqual(missing, [])
        by_id = {item["screen_id"]: item for item in manifest}
        self.assertTrue(by_id["11"]["source_png"].endswith("screen.jpg"))
        self.assertTrue(by_id["24"]["source_png"].endswith("screen.jpg"))
        self.assertTrue(by_id["25"]["source_png"].endswith("screen.png"))
        self.assertEqual(by_id["25"]["viewport_px"], {"width": 390, "height": 884})

        ui_dir = ROOT / "UI"
        if ui_dir.is_dir():
            built = build_manifest(ui_dir)
            self.assertEqual(len(built), 66)
        else:
            # Verify build_manifest behavior with an isolated fixture when raw UI/ is removed
            with tempfile.TemporaryDirectory() as td:
                tmp_ui = Path(td) / "UI"
                s01 = tmp_ui / "screen_01_splash"
                s01.mkdir(parents=True)
                (s01 / "screen.png").write_bytes(b"\x89PNG\r\n\x1a\n")
                (s01 / "code.html").write_text("<html></html>", encoding="utf-8")
                built = build_manifest(tmp_ui)
                self.assertEqual(len(built), 66)
                self.assertEqual(built[0]["screen_id"], "01")
                self.assertEqual(built[0]["status"], "reference")

    def test_ml_provenance_matches_expected_counts(self) -> None:
        prov_path = ROOT / "ml" / "data" / "provenance.json"
        self.assertTrue(prov_path.is_file(), "Run scripts/prepare_ml_data.py first")
        data = json.loads(prov_path.read_text(encoding="utf-8"))
        self.assertEqual(data["dataset_classification"], "SYNTHETIC_V1_PROTOTYPE_ONLY")
        self.assertEqual(len(data["files"]), 6)
        for item in data["files"]:
            self.assertTrue(item["hash_match"])
            self.assertEqual(item["sha256_source"], item["sha256_working_copy"])


if __name__ == "__main__":
    unittest.main()
