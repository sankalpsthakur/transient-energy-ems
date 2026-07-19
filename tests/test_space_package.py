from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from platforms.huggingface.build_space import SOURCE_FILES, build, forbidden_runtime_hits, sha256_file


class SpacePackageTests(unittest.TestCase):
    def test_allowlist_excludes_design_and_planning_sources(self) -> None:
        self.assertIn(".gitattributes", SOURCE_FILES)
        self.assertNotIn("Transient Energy.dc.html", SOURCE_FILES)
        self.assertNotIn("Prompt.md", SOURCE_FILES)
        self.assertNotIn("render.yaml", SOURCE_FILES)

    def test_build_is_deterministic_and_self_bound(self) -> None:
        repo_root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with mock.patch("platforms.huggingface.build_space.clean_revision", return_value="a" * 40):
                first = build(repo_root, root / "first")
                second = build(repo_root, root / "second")
            self.assertEqual(first, second)
            first_manifest = json.loads((root / "first/space-manifest.json").read_text(encoding="utf-8"))
            second_manifest = json.loads((root / "second/space-manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(first_manifest, second_manifest)
            for item in first_manifest["files"]:
                self.assertEqual(
                    sha256_file(root / "first" / item["path"]),
                    sha256_file(root / "second" / item["path"]),
                )
            self.assertEqual(first_manifest["network_required"], False)
            self.assertEqual(first_manifest["operational_write_capability"], "absent")
            self.assertEqual(first_manifest["control_fixture"], "browser_local_simulation_only")
            self.assertEqual(first_manifest["state"], "private_package_candidate")
            self.assertEqual(first_manifest["publication_state_inferred"], False)

    def test_visible_boundary_and_no_remote_runtime_assets(self) -> None:
        repo_root = Path(__file__).resolve().parents[1]
        index = (repo_root / "index.html").read_text(encoding="utf-8")
        self.assertIn('data-test="demo-boundary"', index)
        self.assertIn("FICTIONAL", index)
        self.assertIn("no plant connection", index)
        self.assertNotIn("fonts.googleapis.com", index)
        self.assertNotIn("fonts.gstatic.com", index)

        app = (repo_root / "app.js").read_text(encoding="utf-8")
        self.assertNotIn("GENERATED FROM LIVE EnMS DATA", app)
        self.assertNotIn("endpoint reachable · auth accepted", app)
        self.assertIn("SIMULATED OK", app)
        self.assertIn("no endpoint or authentication was contacted", app)
        self.assertNotIn("UPDATED CONTINUOUSLY FROM THE DATA PLANE", app)
        self.assertIn("STATIC EMBEDDED SNAPSHOT · NO DATA-PLANE CONNECTION", app)

    def test_network_and_secret_gate_fails_closed(self) -> None:
        self.assertEqual(forbidden_runtime_hits("const local = true;"), [])
        cases = {
            '<img src="https://tracker.example/pixel">': "remote HTML asset",
            "@import url('https://fonts.example/type.css')": "remote CSS import",
            "fetch('/telemetry')": "fetch call",
            "new WebSocket('wss://example')": "WebSocket",
            "navigator.sendBeacon('/track', body)": "sendBeacon",
            "-----BEGIN PRIVATE KEY-----": "private key",
            "AKIA" + ("A" * 16): "AWS access key",
        }
        for value, expected in cases.items():
            with self.subTest(expected=expected):
                self.assertIn(expected, forbidden_runtime_hits(value))


if __name__ == "__main__":
    unittest.main()
