"""Source adapters: one entry point per input family."""

from __future__ import annotations

import base64
from typing import Any

from ..geometry import parse_svg_path
from ..models import SourceSpec
from .base import RawGlyph, unicodes_for_label
from .editor import read_editor_document
from .plugin import read_plugin_payload
from .scan import read_scan_images
from .svg import read_svg_files

__all__ = ["RawGlyph", "read_source", "unicodes_for_label"]


def _read_glyph_list(glyphs: list[Any]) -> list[RawGlyph]:
    out: list[RawGlyph] = []
    for glyph in glyphs:
        outline = parse_svg_path(glyph.path)
        if outline.is_empty():
            continue
        if glyph.space == "image" and glyph.bounds:
            outline = outline.translate(float(glyph.bounds.get("x", 0.0)), float(glyph.bounds.get("y", 0.0)))
        unicodes = [glyph.unicode] if glyph.unicode else unicodes_for_label(glyph.label)
        out.append(RawGlyph(
            label=glyph.label,
            outline=outline,
            space=glyph.space,
            unicodes=unicodes,
            advance=glyph.advance,
            row=glyph.row,
            source="glyphs",
        ))
    return out


def read_source(spec: SourceSpec) -> list[RawGlyph]:
    if spec.kind == "glyphs":
        return _read_glyph_list(spec.glyphs or [])

    if spec.kind == "editor":
        return read_editor_document(spec.document or {})

    if spec.kind in ("plugin", "web"):
        return read_plugin_payload(spec.document or {})

    if spec.kind == "svg":
        return read_svg_files(spec.files or {})

    if spec.kind == "scan":
        blobs: list[bytes] = []
        for value in (spec.files or {}).values():
            if not isinstance(value, str):
                continue
            if value.lstrip().startswith("<svg"):
                continue
            try:
                blobs.append(base64.b64decode(value))
            except Exception:  # noqa: BLE001, S112 - skip undecodable entries
                continue
        options = dict(spec.options or {})
        if spec.pen and "pen" not in options:
            options["pen"] = spec.pen
        glyphs, _ = read_scan_images(blobs, options or None)
        return glyphs

    return []
