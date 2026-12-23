"""Offline Stitch UI manifest generator (`docs/ui-manifest.json`).

Strictly offline & safe:
- Never executes HTML/JavaScript
- Never fetches remote URLs
- Rejects symlinks and path escapes outside `UI/`
- Records PNG and JPEG dimensions, SHA-256 hashes, routes, status, and notes
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import struct
from pathlib import Path

# Canonical SRS Appendix A screen routes (01-66)
SCREEN_ROUTES: dict[int, tuple[str, str]] = {
    1: ("/splash", "Splash"),
    2: ("/welcome", "Welcome & product introduction"),
    3: ("/auth/sign-in", "Sign in / create PAUSE account"),
    4: ("/auth/verify", "PAUSE verification code"),
    5: ("/onboarding/language", "Choose language"),
    6: ("/onboarding/permissions", "Protection permissions onboarding"),
    7: ("/onboarding/limited", "Limited protection / consent skipped"),
    8: ("/onboarding/guardian", "Guardian setup introduction"),
    9: ("/home", "Home — payment dashboard"),
    10: ("/pay/scan", "QR scanner"),
    11: ("/pay/scan/error", "QR invalid / camera unavailable"),
    12: ("/pay/upi-id", "Enter UPI ID"),
    13: ("/pay/contacts", "Pay using contacts"),
    14: ("/pay/number", "Pay using mobile number"),
    15: ("/pay/receiver-unresolved", "UPI ID not found / resolution unavailable"),
    16: ("/pay/receiver", "Review receiver"),
    17: ("/pay/amount", "Enter payment amount"),
    18: ("/pay/fixed-amount", "Fixed amount / signed request"),
    19: ("/pay/provider", "Choose payment app"),
    20: ("/pay/provider-unavailable", "No compatible payment app"),
    21: ("/pay/recent", "Recent and saved receivers"),
    22: ("/pay/assessing", "Assessing payment risk"),
    23: ("/pay/low", "Low observed risk / automatic handoff"),
    24: ("/risk/medium", "Medium risk warning"),
    25: ("/risk/purpose", "Payment-purpose verification"),
    26: ("/risk/purpose-result", "Purpose result / scam-specific advice"),
    27: ("/risk/high", "High risk intervention"),
    28: ("/risk/evidence", "Risk evidence & signal availability"),
    29: ("/risk/cooling", "Cooling-off countdown"),
    30: ("/risk/guardian-pending", "Guardian review pending / alert delivery"),
    31: ("/risk/guardian-feedback", "Guardian advises stopping"),
    32: ("/risk/continue", "Continue despite risk / final review"),
    33: ("/pay/cancelled", "Payment request cancelled"),
    34: ("/risk/incomplete", "Risk check incomplete / offline"),
    35: ("/pay/handoff", "Secure handoff transition"),
    36: ("/demo/external-google-pay", "Google Pay interaction — external demo"),
    37: ("/pay/handoff-error", "Handoff rejected / unsupported"),
    38: ("/pay/outcome-reported", "Provider reported success"),
    39: ("/pay/outcome-unknown", "Outcome unknown / failed / returned"),
    40: ("/activity", "Activity — request history"),
    41: ("/activity/detail", "Payment request details"),
    42: ("/activity/empty", "Activity empty / filter no results"),
    43: ("/safety/guardians", "Guardian centre"),
    44: ("/guardian/invite", "Add / invite trusted contact"),
    45: ("/guardian/invitation", "Invitation pending / verified relationship"),
    46: ("/guardian/policy", "Guardian preferences / protection policy"),
    47: ("/guardian/incoming", "Guardian incoming alert / review"),
    48: ("/guardian/response-sent", "Guardian response recorded"),
    49: ("/safety", "Safety hub"),
    50: ("/safety/protection", "Background protection status"),
    51: ("/safety/device", "Device safety & observed signals"),
    52: ("/safety/check", "Scam checker input"),
    53: ("/safety/check/result", "Scam checker result"),
    54: ("/safety/check/qr", "QR / payment-link safety analysis"),
    55: ("/safety/learn", "Scam awareness library"),
    56: ("/safety/learn/article", "Scam awareness article"),
    57: ("/safety/practice", "Interactive scam practice"),
    58: ("/safety/emergency", "Emergency assistance"),
    59: ("/safety/report", "Incident summary & reporting assistance"),
    60: ("/profile", "Profile"),
    61: ("/profile/payment-preferences", "Payment preferences"),
    62: ("/profile/accessibility", "Language, voice & accessibility"),
    63: ("/profile/permissions", "Permissions management"),
    64: ("/profile/privacy", "Privacy & data centre"),
    65: ("/profile/about", "Help, legal & about PAUSE"),
    66: ("/notifications", "Notifications & alert inbox"),
}

SCREEN_NOTES: dict[int, str] = {
    9: "Visual PNG shows floating bottom nav overlapping bottom edge of Safety tip card; reserve scroll padding in RN. Make intelligence status badge dynamic.",
    11: "Exported image is screen.jpg (487x1105) rather than screen.png; usable reference.",
    24: "Exported image is screen.jpg (487x1105) rather than screen.png. Change static 'pasted from clipboard' copy to 'pasted into PAUSE' (no clipboard surveillance).",
    25: "Added 2026-12-23. In RN (Task 07), keep 'Review my payment' CTA disabled until a radio option (incl. 'Other / Not sure') is selected.",
    36: "Demo-only illustrative Google Pay handoff frame; no PIN/OTP/credential inputs permitted.",
    49: "Make 'Background protection' pill dynamic (disabled/unavailable unless P1 foreground service is implemented and enabled).",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def png_dimensions(path: Path) -> tuple[int, int] | None:
    with open(path, "rb") as f:
        if f.read(8) != b"\x89PNG\r\n\x1a\n":
            return None
        f.read(4)
        if f.read(4) != b"IHDR":
            return None
        return struct.unpack(">II", f.read(8))


def jpeg_dimensions(path: Path) -> tuple[int, int] | None:
    data = path.read_bytes()
    if not data.startswith(b"\xff\xd8"):
        return None
    i = 2
    while i < len(data) - 9:
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack(">HH", data[i + 5 : i + 9])
            return (w, h)
        if marker in (0xD8, 0xD9):
            i += 2
            continue
        length = struct.unpack(">H", data[i + 2 : i + 4])[0]
        i += 2 + length
    return None


def safe_rel(root: Path, path: Path) -> str:
    resolved_root = root.resolve()
    resolved_path = path.resolve()
    if os.path.commonpath([str(resolved_root), str(resolved_path)]) != str(resolved_root):
        raise ValueError(f"Path escapes UI root: {path}")
    return f"UI/{resolved_path.relative_to(resolved_root).as_posix()}"


def build_manifest(ui_root: Path) -> list[dict]:
    if not ui_root.is_dir():
        raise FileNotFoundError(f"UI directory not found: {ui_root}")

    dirs_by_num: dict[int, list[Path]] = {}
    for entry in sorted(ui_root.iterdir(), key=lambda p: p.name):
        if entry.is_symlink():
            raise ValueError(f"Symlink rejected in UI directory: {entry}")
        if not entry.is_dir():
            continue
        m = re.match(r"^screen_(\d{2})_(.+)$", entry.name)
        if m:
            num = int(m.group(1))
            dirs_by_num.setdefault(num, []).append(entry)

    manifest: list[dict] = []
    for num in range(1, 67):
        route, title = SCREEN_ROUTES[num]
        matches = dirs_by_num.get(num, [])
        if not matches:
            manifest.append(
                {
                    "screen_id": f"{num:02d}",
                    "name": title,
                    "route": route,
                    "source_png": None,
                    "source_html": None,
                    "sha256_png": None,
                    "sha256_html": None,
                    "viewport_px": None,
                    "status": "missing",
                    "mapping_confidence": "none",
                    "notes": "No matching directory found under UI/.",
                }
            )
            continue

        if len(matches) > 1:
            manifest.append(
                {
                    "screen_id": f"{num:02d}",
                    "name": title,
                    "route": route,
                    "source_png": None,
                    "source_html": None,
                    "sha256_png": None,
                    "sha256_html": None,
                    "viewport_px": None,
                    "status": "ambiguous",
                    "mapping_confidence": "low",
                    "notes": f"Multiple directories matched screen {num:02d}: {[m.name for m in matches]}",
                }
            )
            continue

        d = matches[0]
        html_p = d / "code.html"
        png_p = d / "screen.png"
        jpg_p = d / "screen.jpg"

        src_html = safe_rel(ui_root, html_p) if html_p.is_file() and not html_p.is_symlink() else None
        sha_html = sha256_file(html_p) if src_html else None

        img_p = png_p if png_p.is_file() else (jpg_p if jpg_p.is_file() else None)
        if img_p is not None and img_p.is_symlink():
            raise ValueError(f"Symlink image rejected: {img_p}")
        src_img = safe_rel(ui_root, img_p) if img_p else None
        sha_img = sha256_file(img_p) if img_p else None

        dims = None
        if img_p is not None:
            dims = png_dimensions(img_p) if img_p.suffix.lower() == ".png" else jpeg_dimensions(img_p)
        viewport = {"width": dims[0], "height": dims[1]} if dims else None

        if src_html and src_img:
            status = "reference"
            confidence = "high" if img_p and img_p.suffix.lower() == ".png" else "high_jpg_substitute"
        elif src_html or src_img:
            status = "ambiguous"
            confidence = "partial"
        else:
            status = "missing"
            confidence = "none"

        notes_parts = []
        if num in SCREEN_NOTES:
            notes_parts.append(SCREEN_NOTES[num])
        if src_html:
            txt = html_p.read_text(encoding="utf-8", errors="replace")
            if "cdn.tailwindcss.com" in txt.lower():
                notes_parts.append("HTML uses Tailwind CDN (design ref only; do not execute).")
            if "material-symbols" in txt.lower() or "material+symbols" in txt.lower():
                notes_parts.append("HTML references Material Symbols Rounded.")
            if "../../prototype.js" in txt:
                notes_parts.append("References missing ../../prototype.js (ignore in RN port).")
        notes_parts.append("Asset licence: owner-supplied Stitch export; review before public release.")

        manifest.append(
            {
                "screen_id": f"{num:02d}",
                "name": title,
                "route": route,
                "source_png": src_img,
                "source_html": src_html,
                "sha256_png": sha_img,
                "sha256_html": sha_html,
                "viewport_px": viewport,
                "status": status,
                "mapping_confidence": confidence,
                "notes": " ".join(notes_parts),
            }
        )

    return manifest


def main() -> int:
    ui_root = Path("UI")
    out_path = Path("docs/ui-manifest.json")
    manifest = build_manifest(ui_root)
    out_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    counts: dict[str, int] = {}
    for item in manifest:
        counts[item["status"]] = counts.get(item["status"], 0) + 1
    print(f"Wrote {len(manifest)} entries -> {out_path} ({counts})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
