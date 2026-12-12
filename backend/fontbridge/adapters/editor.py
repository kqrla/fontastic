"""Adapter: the fontasy studio / fabric editor project documents.

Both editor generations are accepted:

* this repository's `FontProject`  -> {glyphs: {char: {unicode, path, width}}}
* the fabric editor export         -> {glyphs: [{character, svgPath, ...}]}

Paths are authored in font units, y-up, baseline at 0, so no conversion is
needed here.
"""

from __future__ import annotations

from typing import Any

from ..geometry import parse_svg_path
from .base import RawGlyph, unicodes_for_label


def _glyph_from_entry(label: str, entry: Any) -> RawGlyph | None:
    if isinstance(entry, str):
        path, advance, unicode_value = entry, None, None
    elif isinstance(entry, dict):
        path = entry.get("path") or entry.get("svgPath") or entry.get("d")
        advance = entry.get("width") or entry.get("advanceWidth")
        unicode_value = entry.get("unicode")
    else:
        return None
    if not path or not str(path).strip():
        return None
    outline = parse_svg_path(str(path))
    if outline.is_empty():
        return None
    unicodes = [int(unicode_value)] if unicode_value else unicodes_for_label(label)
    return RawGlyph(
        label=label,
        outline=outline,
        space="font",
        unicodes=unicodes,
        advance=float(advance) if advance else None,
        source="editor",
    )


def read_editor_document(document: dict[str, Any]) -> list[RawGlyph]:
    glyphs = document.get("glyphs")
    out: list[RawGlyph] = []
    if isinstance(glyphs, dict):
        for key, entry in glyphs.items():
            label = key
            if isinstance(entry, dict):
                label = entry.get("char") or entry.get("character") or key
            glyph = _glyph_from_entry(str(label), entry)
            if glyph:
                out.append(glyph)
    elif isinstance(glyphs, list):
        for entry in glyphs:
            if not isinstance(entry, dict):
                continue
            label = entry.get("character") or entry.get("char") or entry.get("label")
            if not label:
                continue
            glyph = _glyph_from_entry(str(label), entry)
            if glyph:
                out.append(glyph)
    return out
