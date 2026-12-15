#!/usr/bin/env python3
"""Assemble the frozen, unapproved Script Library review candidate locally."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit
import zipfile


ROOT = Path(__file__).resolve().parent.parent
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
PACKET = f"tribal-chronicle-v{VERSION}"
SOURCE = ROOT / "docs" / "submissions" / PACKET
ARTIFACT = "scripts/library/combined-records.js"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inside_artifacts(path):
    """Reject symlink escapes before any output is written."""
    boundary = ROOT / "artifacts"
    resolved = path.resolve()
    if not boundary.resolve().is_relative_to(ROOT) or not resolved.is_relative_to(boundary.resolve()):
        raise ValueError(f"Output escapes repository artifacts directory: {path}")
    return resolved


def read_required(path):
    data = path.read_bytes()
    if not data:
        raise ValueError(f"Required file is empty: {path}")
    return data


def frozen_candidate():
    manifest_bytes = read_required(SOURCE / "candidate.json")
    manifest = json.loads(manifest_bytes)
    commit = manifest.get("sourceCommit", "")
    identity = manifest.get("artifact", {})
    sha256 = identity.get("sha256", "")
    if (not re.fullmatch(r"[a-f0-9]{40}", commit) or manifest.get("version") != VERSION
            or manifest.get("name") != "Tribal Chronicle"
            or identity != {"path": ARTIFACT, "sha256": sha256}
            or not re.fullmatch(r"[a-f0-9]{64}", sha256)):
        raise ValueError(f"Candidate manifest must identify an exact v{VERSION} commit and artifact SHA-256")
    result = subprocess.run(["git", "show", f"{commit}:{ARTIFACT}"], cwd=ROOT,
                            check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    code = result.stdout
    if digest(code) != sha256:
        raise ValueError("Canonical Git artifact SHA-256 differs from candidate manifest")
    if not code.startswith(f"/* Simple Geb — Tribal Chronicle v{VERSION}\n".encode()):
        raise ValueError("Canonical artifact has an unexpected version header")
    return manifest, {"combined-records.js": code, "candidate.json": manifest_bytes}


def full_contents(manifest, files):
    for name in ("README.md", "submission-message.md", "requirements.md", "guidelines-notes.md",
                 "validation.json", "validation-log.txt"):
        data = read_required(SOURCE / name)
        files[name] = data
    for source_name, name in (("script-library-review.md", "candidate-notes.md"),
                              ("approval-workflow.md", "approval-workflow.md"),
                              ("verification.md", "verification.md"),
                              ("development.md", "development.md")):
        files[name] = read_required(ROOT / "docs" / source_name)
    for name, data in list(files.items()):
        if name.endswith(".md"):
            data = data.replace(b"../../approval-workflow.md", b"approval-workflow.md")
            data = data.replace(b"../../script-library-review.md", b"candidate-notes.md")
            data = data.replace(b"script-library-review.md", b"candidate-notes.md")
            data = data.replace(f"submissions/{PACKET}/README.md".encode(), b"README.md")
            files[name] = data
    verify_markdown_links(files)

    report = json.loads(files["validation.json"])
    artifact = report.get("artifact", {})
    if (report.get("schema") != "combined-daily-records-offline-validation/v1"
            or report.get("status") != "passed" or report.get("version") != VERSION
            or report.get("sourceCommit") != manifest["sourceCommit"]
            or artifact.get("sha256") != manifest["artifact"]["sha256"]
            or artifact.get("expectedSha256") != manifest["artifact"]["sha256"]
            or artifact.get("sourceGitBlobVerified") is not True
            or report.get("realNetworkAttempts") != 0
            or not report.get("cases")
            or any(case.get("status") != "passed" for case in report["cases"])):
        raise ValueError("Validation report must pass and identify the frozen artifact")

    previews = ROOT / "artifacts" / "submission-previews" / f"v{VERSION}"
    found = []
    for name in ("players.png", "tribes.png", "settings.png"):
        source = previews / name
        if source.exists():
            inside_artifacts(source)
            data = read_required(source)
            if not data.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError(f"Screenshot is not a PNG: {source}")
            files[f"screenshots/{name}"] = data
            found.append(name)
    print("Screenshots: " + (", ".join(found) if found else "not included (none available)"))
    files["SHA256SUMS"] = "".join(
        f"{digest(data)}  {name}\n" for name, data in sorted(files.items())
    ).encode()


def verify_markdown_links(files):
    """All local Markdown destinations must be included in this standalone packet."""
    for name, data in files.items():
        if not name.endswith(".md"):
            continue
        for destination in re.findall(r"\]\(([^\s)]+)(?:\s+[^)]*)?\)", data.decode("utf-8")):
            link = urlsplit(destination.strip("<>"))
            if link.scheme or link.netloc or not link.path:
                continue
            target = unquote(link.path)
            if target not in files:
                raise ValueError(f"Broken relative Markdown link in {name}: {destination}")
    print("Standalone Markdown links: verified")


def write_packet(directory, files):
    # Never erase a previous package or overwrite a different frozen code artifact.
    script = inside_artifacts(directory / "combined-records.js")
    if script.exists() and script.read_bytes() != files["combined-records.js"]:
        raise ValueError(f"Refusing to overwrite different frozen artifact: {script}")
    targets = {name: inside_artifacts(directory / name) for name in files}
    for name, target in targets.items():
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(files[name])
    for name, target in targets.items():
        if target.read_bytes() != files[name]:
            raise ValueError(f"Staged file verification failed: {target}")


def write_zip(path, files):
    path = inside_artifacts(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    # Fixed timestamps, permissions, order and stored bytes make identical inputs reproducible.
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_STORED) as archive:
        for name, data in sorted(files.items()):
            if not re.fullmatch(r"(?:screenshots/)?[A-Za-z0-9._-]+", name):
                raise ValueError(f"Unsafe ZIP filename: {name}")
            entry = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)
    with zipfile.ZipFile(path) as archive:
        if archive.testzip() is not None or archive.namelist() != sorted(files):
            raise ValueError("ZIP CRC or file inventory verification failed")
        for name, data in files.items():
            if archive.read(name) != data:
                raise ValueError(f"ZIP content verification failed: {name}")
    print(f"ZIP: {path}\nSHA-256: {digest(path.read_bytes())}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", action="store_true", help=(
        "stage only the exact Git artifact and candidate.json for validation/screenshots; "
        "do not require reports or create a ZIP"))
    args = parser.parse_args()
    manifest, files = frozen_candidate()
    directory = inside_artifacts(ROOT / "artifacts" / "submissions" / PACKET)
    if not args.stage:
        full_contents(manifest, files)
    write_packet(directory, files)
    print(f"Staged: {directory}\nArtifact SHA-256: {manifest['artifact']['sha256']}")
    if not args.stage:
        write_zip(directory.parent / f"{PACKET}-submission.zip", files)
    print("Files:\n" + "\n".join(f"  {name}" for name in sorted(files)))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError, zipfile.BadZipFile) as error:
        print(f"Error: {error}", file=sys.stderr)
        sys.exit(1)
