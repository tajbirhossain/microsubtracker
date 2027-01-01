#!/usr/bin/env python3
"""Wire release signing into an Expo-prebuilt android/ tree for CI Play uploads."""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path


def require(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"Missing required env: {name}")
    return value


def replace_balanced_block(source: str, marker: str, replacement: str) -> str:
    start = source.find(marker)
    if start == -1:
        raise SystemExit(f"Could not find {marker!r} in android/app/build.gradle")

    brace = source.find("{", start)
    if brace == -1:
        raise SystemExit(f"No opening brace after {marker!r}")

    depth = 0
    end = None
    for i, ch in enumerate(source[brace:], start=brace):
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                end = i + 1
                break
    if end is None:
        raise SystemExit(f"Unbalanced block starting at {marker!r}")

    return source[:start] + replacement.rstrip() + source[end:]


def set_release_signing_config(source: str) -> str:
    """Flip only buildTypes.release to signingConfigs.release (leave debug alone)."""
    match = re.search(r"buildTypes\s*\{", source)
    if not match:
        raise SystemExit("Could not find buildTypes in android/app/build.gradle")

    start = match.start()
    brace = source.find("{", match.end() - 1)
    depth = 0
    end = None
    for i, ch in enumerate(source[brace:], start=brace):
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                end = i + 1
                break
    if end is None:
        raise SystemExit("Unbalanced buildTypes block")

    block = source[start:end]
    release = re.search(r"\brelease\s*\{", block)
    if not release:
        raise SystemExit("Could not find release buildType")

    rel_brace = block.find("{", release.end() - 1)
    rel_depth = 0
    rel_end = None
    for i, ch in enumerate(block[rel_brace:], start=rel_brace):
        if ch == "{":
            rel_depth += 1
        elif ch == "}":
            rel_depth -= 1
            if rel_depth == 0:
                rel_end = i + 1
                break
    if rel_end is None:
        raise SystemExit("Unbalanced release buildType")

    release_block = block[release.start() : rel_end]
    if "signingConfig signingConfigs.release" in release_block:
        patched_release = release_block
    elif "signingConfig signingConfigs.debug" in release_block:
        patched_release = release_block.replace(
            "signingConfig signingConfigs.debug",
            "signingConfig signingConfigs.release",
            1,
        )
    else:
        # Insert before the closing brace of release { }
        patched_release = (
            release_block[: release_block.rfind("}")]
            + "            signingConfig signingConfigs.release\n"
            + release_block[release_block.rfind("}") :]
        )

    patched_block = block[: release.start()] + patched_release + block[rel_end:]
    return source[:start] + patched_block + source[end:]


def main() -> None:
    store_file = require("ANDROID_KEYSTORE_PATH")
    key_alias = require("ANDROID_KEY_ALIAS")
    store_password = require("ANDROID_KEYSTORE_PASSWORD")
    key_password = require("ANDROID_KEY_PASSWORD")

    root = Path("android")
    app_gradle = root / "app" / "build.gradle"
    props = root / "gradle.properties"

    if not app_gradle.is_file():
        raise SystemExit(f"Missing {app_gradle} — run expo prebuild first")

    keystore = Path(store_file)
    if not keystore.is_file():
        raise SystemExit(f"Keystore not found: {keystore}")

    try:
        store_file_for_gradle = keystore.resolve().relative_to((root / "app").resolve()).as_posix()
    except ValueError:
        store_file_for_gradle = keystore.resolve().as_posix()

    prop_lines = {
        "MICROSUB_UPLOAD_STORE_FILE": store_file_for_gradle,
        "MICROSUB_UPLOAD_KEY_ALIAS": key_alias,
        "MICROSUB_UPLOAD_STORE_PASSWORD": store_password,
        "MICROSUB_UPLOAD_KEY_PASSWORD": key_password,
    }
    existing = props.read_text(encoding="utf-8") if props.exists() else ""
    kept = [
        ln
        for ln in existing.splitlines()
        if ln.split("=", 1)[0] not in prop_lines
    ]
    kept.extend(f"{k}={v}" for k, v in prop_lines.items())
    props.write_text("\n".join(kept) + "\n", encoding="utf-8")

    props_block = """
// CI upload-key signing (injected by scripts/ci/configure-android-signing.py)
def MICROSUB_UPLOAD_STORE_FILE = findProperty('MICROSUB_UPLOAD_STORE_FILE')
def MICROSUB_UPLOAD_KEY_ALIAS = findProperty('MICROSUB_UPLOAD_KEY_ALIAS')
def MICROSUB_UPLOAD_STORE_PASSWORD = findProperty('MICROSUB_UPLOAD_STORE_PASSWORD')
def MICROSUB_UPLOAD_KEY_PASSWORD = findProperty('MICROSUB_UPLOAD_KEY_PASSWORD')
"""

    signing_configs = """
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            if (MICROSUB_UPLOAD_STORE_FILE) {
                storeFile file(MICROSUB_UPLOAD_STORE_FILE)
                storePassword MICROSUB_UPLOAD_STORE_PASSWORD
                keyAlias MICROSUB_UPLOAD_KEY_ALIAS
                keyPassword MICROSUB_UPLOAD_KEY_PASSWORD
                storeType 'PKCS12'
            }
        }
    }
"""

    gradle = app_gradle.read_text(encoding="utf-8")

    if "MICROSUB_UPLOAD_STORE_FILE" not in gradle:
        android_match = re.search(r"(?m)^android\s*\{", gradle)
        if not android_match:
            raise SystemExit("Could not find android { in build.gradle")
        insert_at = android_match.start()
        gradle = gradle[:insert_at] + props_block.strip() + "\n\n" + gradle[insert_at:]

    gradle = replace_balanced_block(gradle, "signingConfigs {", signing_configs)
    gradle = set_release_signing_config(gradle)

    if "signingConfig signingConfigs.release" not in gradle:
        raise SystemExit("Failed to set release signingConfig — Expo template may have changed")

    app_gradle.write_text(gradle, encoding="utf-8")
    print(f"Configured release signing → storeFile={store_file_for_gradle} alias={key_alias}")


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as exc:  # noqa: BLE001
        print(exc, file=sys.stderr)
        raise SystemExit(1) from exc
