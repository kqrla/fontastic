"""Adapter: vector lettering as SVG (fontasy-mask output, any vector source)."""

from __future__ import annotations

import base64
import binascii
import io
import zipfile
from typing import Any

from ..geometry import parse_svg_document
from .base import RawGlyph, char_for_filename


def _decode(value: str) -> str:
    if value.lstrip().startswith("<"):
        return value
    try:
        return base64.b64decode(value, validate=False).decode("utf-8", "replace")
    except (binascii.Error, ValueError):
        return value


def read_svg_files(files: dict[str, Any]) -> list[RawGlyph]:
    out: list[RawGlyph] = []
    for name, value in files.items():
        if not isinstance(value, str):
            continue
        if name.lower().endswith(".zip"):
            out.extend(_read_zip(value))
            continue
        text = _decode(value)
        char = char_for_filename(name)
        if not char:
            continue
        outline = parse_svg_document(text)
        if outline.is_empty():
            continue
        out.append(RawGlyph(label=char, outline=outline, space="image", unicodes=[ord(char)], source="svg"))
    return out


def _read_zip(text: str) -> list[RawGlyph]:
    raw = base64.b64decode(text)
    out: list[RawGlyph] = []
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        for info in archive.infolist():
            if info.is_dir() or not info.filename.lower().endswith(".svg"):
                continue
            char = char_for_filename(info.filename)
            if not char:
                continue
            outline = parse_svg_document(archive.read(info).decode("utf-8", "replace"))
            if outline.is_empty():
                continue
            out.append(RawGlyph(label=char, outline=outline, space="image", unicodes=[ord(char)], source="svg"))
    return out
