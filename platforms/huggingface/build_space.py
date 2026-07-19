#!/usr/bin/env python3
"""Build a deterministic, allowlisted Hugging Face static Space package."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path

ARTIFACT_VERSION = "0.1.0-rc.2"
REPO_ID = "sankalpsthakur/transient-energy-ems"
OWNED_MARKER = ".owned-hf-space-package-v1"
SOURCE_FILES = (
    ".gitattributes",
    "LICENSE",
    "THIRD_PARTY_NOTICES.md",
    "app.js",
    "index.html",
    "styles.css",
    "tests/index.html",
    "tests/runner.js",
)

FORBIDDEN_RUNTIME_PATTERNS = {
    "remote HTML asset": re.compile(
        r"<(?:script|link|img|iframe|audio|video|source)\b[^>]*(?:src|href)\s*=\s*['\"]https?://",
        re.IGNORECASE,
    ),
    "remote CSS import": re.compile(r"@import\s+(?:url\()?\s*['\"]?https?://", re.IGNORECASE),
    "remote CSS URL": re.compile(r"url\(\s*['\"]?https?://", re.IGNORECASE),
    "fetch call": re.compile(r"\bfetch\s*\("),
    "XMLHttpRequest": re.compile(r"\bXMLHttpRequest\b"),
    "WebSocket": re.compile(r"\bWebSocket\s*\("),
    "EventSource": re.compile(r"\bEventSource\s*\("),
    "sendBeacon": re.compile(r"\bnavigator\.sendBeacon\s*\("),
    "private key": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    "AWS access key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "GitHub token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def clean_revision(repo_root: Path) -> str:
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=repo_root, text=True).strip()
    status = subprocess.check_output(["git", "status", "--porcelain"], cwd=repo_root, text=True).strip()
    if status:
        raise ValueError("Space build requires a clean Git checkout")
    return revision


def prepare_owned_dir(path: Path) -> None:
    marker = path / OWNED_MARKER
    if path.exists():
        if not marker.is_file() or marker.read_text(encoding="utf-8").strip() != OWNED_MARKER[1:]:
            raise ValueError(f"refusing to replace unowned package directory: {path}")
        shutil.rmtree(path)
    path.mkdir(parents=True)
    marker.write_text(OWNED_MARKER[1:] + "\n", encoding="utf-8", newline="\n")


def forbidden_runtime_hits(text: str) -> list[str]:
    return [name for name, pattern in FORBIDDEN_RUNTIME_PATTERNS.items() if pattern.search(text)]


def build(repo_root: Path, output_dir: Path) -> dict:
    revision = clean_revision(repo_root)
    prepare_owned_dir(output_dir)
    card = repo_root / "platforms/huggingface/README.md"
    shutil.copy2(card, output_dir / "README.md")
    for relative in SOURCE_FILES:
        source = repo_root / relative
        if not source.is_file() or source.is_symlink():
            raise ValueError(f"Space allowlist member must be a regular file: {relative}")
        destination = output_dir / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)
    deployable_text = "\n".join(
        (output_dir / relative).read_text(encoding="utf-8")
        for relative in ("README.md", "index.html", "styles.css", "app.js", "tests/index.html", "tests/runner.js")
    )
    hits = forbidden_runtime_hits(deployable_text)
    if hits:
        raise ValueError("Space package contains forbidden runtime dependencies: " + ", ".join(hits))
    files = []
    for path in sorted(output_dir.rglob("*"), key=lambda item: item.relative_to(output_dir).as_posix()):
        if not path.is_file() or path.name in {OWNED_MARKER, "space-manifest.json", "SHA256SUMS"}:
            continue
        relative = path.relative_to(output_dir).as_posix()
        files.append({"path": relative, "bytes": path.stat().st_size, "sha256": sha256_file(path)})
    manifest = {
        "artifact_version": ARTIFACT_VERSION,
        "repo_id": REPO_ID,
        "source_commit": revision,
        "sdk": "static",
        "network_required": False,
        "backend_present": False,
        "operational_write_capability": "absent",
        "control_fixture": "browser_local_simulation_only",
        "claim_boundary": "fictional_disconnected_workflow_not_plant_control_deployment_savings_or_conformity",
        "files": files,
        "state": "private_package_candidate",
        "publication_state_inferred": False,
    }
    (output_dir / "space-manifest.json").write_text(
        json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8", newline="\n"
    )
    rows = [f"{item['sha256']}  {item['path']}" for item in files]
    rows.append(f"{sha256_file(output_dir / 'space-manifest.json')}  space-manifest.json")
    (output_dir / "SHA256SUMS").write_text("\n".join(rows) + "\n", encoding="utf-8", newline="\n")
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo-root", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    build(args.repo_root.resolve(), args.output_dir.resolve())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
