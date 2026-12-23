"""Static privacy audit verifying no forbidden Android permissions are declared."""

from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FORBIDDEN_PERMISSIONS = (
    "QUERY_ALL_PACKAGES",
    "READ_SMS",
    "RECEIVE_SMS",
    "READ_CALL_LOG",
    "RECORD_AUDIO",
    "BIND_ACCESSIBILITY_SERVICE",
    "SYSTEM_ALERT_WINDOW",
)


def _strip_comments(text: str, suffix: str) -> str:
    if suffix == ".xml":
        return re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return re.sub(r"//.*", "", text)


class TestAndroidManifestPrivacy(unittest.TestCase):
    def test_no_forbidden_permissions_declared(self) -> None:
        targets = [
            ROOT
            / "apps"
            / "mobile"
            / "modules"
            / "pause-device-intelligence"
            / "android"
            / "src"
            / "main"
            / "AndroidManifest.xml",
            ROOT
            / "apps"
            / "mobile"
            / "modules"
            / "pause-upi-adapter"
            / "android"
            / "src"
            / "main"
            / "AndroidManifest.xml",
            ROOT / "apps" / "mobile" / "plugins" / "withPauseNativeConfig.js",
        ]
        for path in targets:
            stripped = _strip_comments(path.read_text(encoding="utf-8"), path.suffix)
            for perm in FORBIDDEN_PERMISSIONS:
                self.assertNotIn(perm, stripped, f"Forbidden permission {perm} found in {path}")


if __name__ == "__main__":
    unittest.main()
