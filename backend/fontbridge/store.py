"""Build registry on disk: one directory per build, manifest.json + artifacts."""

from __future__ import annotations

import json
import re
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

_SAFE_NAME = re.compile(r"^[A-Za-z0-9._\[\]()-]+$")


class BuildStore:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.root.mkdir(parents=True, exist_ok=True)

    def new_id(self) -> str:
        stamp = datetime.now(UTC).strftime("%Y%m%d%H%M%S")
        return f"b{stamp}-{uuid.uuid4().hex[:6]}"

    def dir_for(self, build_id: str) -> Path:
        return self.root / build_id

    def create(self) -> tuple[str, Path]:
        build_id = self.new_id()
        directory = self.dir_for(build_id)
        directory.mkdir(parents=True, exist_ok=False)
        return build_id, directory

    def write_manifest(self, build_id: str, manifest: dict[str, Any]) -> Path:
        path = self.dir_for(build_id) / "manifest.json"
        path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        return path

    def read_manifest(self, build_id: str) -> dict[str, Any] | None:
        path = self.dir_for(build_id) / "manifest.json"
        if not path.is_file():
            return None
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return None

    def list_builds(self, limit: int = 50) -> list[dict[str, Any]]:
        entries: list[dict[str, Any]] = []
        for directory in sorted(self.root.iterdir(), reverse=True):
            if not directory.is_dir():
                continue
            manifest = self.read_manifest(directory.name)
            if manifest:
                entries.append({
                    "build_id": manifest.get("build_id"),
                    "family": manifest.get("family"),
                    "created_at": manifest.get("created_at"),
                    "files": len(manifest.get("files", [])),
                })
            if len(entries) >= limit:
                break
        return entries

    def file_path(self, build_id: str, name: str) -> Path | None:
        if not _SAFE_NAME.match(name) or ".." in name:
            return None
        path = self.dir_for(build_id) / name
        return path if path.is_file() else None
