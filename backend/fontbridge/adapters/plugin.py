"""Adapter: fontasy / fontasy_fork / fontasy-mask plugin payloads.

The plugin posts `sections` of traced characters, each with a `vectorPath`
already in bbox-local pixels (y down).  We re-anchor every contour at its
absolute image position so the shared normaliser can align baselines.

The standalone web apps in those repositories post the same payload, plus a
`mode`: `alphabetic` (rows classified against the main table), `dingbat`
(every shape is a symbol, mapped to the private use area in source order) or
`bead` (A-Z bead sheet).  `textureMode` names the pen the raster was drawn
with; it is already baked into the traced path, so it is carried, not re-applied.
"""

from __future__ import annotations

from typing import Any

from ..geometry import parse_svg_path
from .base import DINGBAT_BASE, RawGlyph, canonical_section, unicodes_for_label


def _from_char(entry: dict[str, Any], section: str, index: int) -> RawGlyph | None:
    section = canonical_section(section) or "caps"
    path = entry.get("vectorPath") or entry.get("path") or entry.get("d")
    if not path:
        return None
    outline = parse_svg_path(str(path))
    if outline.is_empty():
        return None
    bounds = entry.get("bounds") or {}
    dx = float(bounds.get("x", 0.0))
    dy = float(bounds.get("y", 0.0))
    if dx or dy:
        outline = outline.translate(dx, dy)
    label = str(entry.get("label") or entry.get("character") or f"{section}{index + 1:02d}")
    unicodes = unicodes_for_label(label, section=section, index=index)
    return RawGlyph(
        label=label,
        outline=outline,
        space="image",
        unicodes=unicodes,
        advance=None,
        row=entry.get("row"),
        section=section,
        source="plugin",
    )


def _assign_rows(entries: list[tuple[RawGlyph, dict[str, Any]]]) -> None:
    """Cluster glyphs into text rows from their source bounds.

    The plugin payload has no row field, but every glyph carries its absolute
    box, so rows can be recovered the same way the scan pipeline groups them.
    """
    if not entries:
        return

    def span(glyph: RawGlyph, bounds: dict[str, Any]) -> tuple[float, float]:
        _, y0, _, y1 = glyph.outline.bbox()
        top = float(bounds.get("y", y0))
        height = float(bounds.get("h", y1 - y0))
        return top, max(height, 1.0)

    ordered = sorted(entries, key=lambda item: span(*item)[0] + span(*item)[1] / 2)
    rows: list[list[tuple[RawGlyph, dict[str, Any]]]] = []
    for item in ordered:
        top, height = span(*item)
        center = top + height / 2
        if rows:
            last = rows[-1]
            spans = [span(*entry) for entry in last]
            avg_center = sum(t + h / 2 for t, h in spans) / len(spans)
            avg_height = sum(h for _, h in spans) / len(spans)
            if abs(center - avg_center) <= avg_height * 0.55:
                last.append(item)
                continue
        rows.append([item])
    for index, row in enumerate(rows):
        for glyph, _ in row:
            glyph.row = index


def _apply_mode(glyphs: list[RawGlyph], mode: str) -> None:
    """Resolve the payload's glyph-set mode onto the collected glyphs."""
    if mode == "dingbat":
        next_cp = DINGBAT_BASE
        for glyph in glyphs:
            if glyph.unicodes and all(cp >= DINGBAT_BASE for cp in glyph.unicodes):
                continue
            glyph.unicodes = [next_cp]
            next_cp += 1
        return
    if mode == "bead":
        for index, glyph in enumerate(glyphs):
            if not glyph.unicodes and index < 26:
                glyph.unicodes = [ord("A") + index]


def read_plugin_payload(payload: dict[str, Any]) -> list[RawGlyph]:
    mode = str(payload.get("mode") or "alphabetic").strip().lower()
    out: list[RawGlyph] = []
    placed: list[tuple[RawGlyph, dict[str, Any]]] = []
    sections = payload.get("sections")
    if isinstance(sections, list):
        for section in sections:
            if not isinstance(section, dict):
                continue
            kind = str(section.get("type") or "caps")
            if kind == "skip":
                continue
            for index, entry in enumerate(section.get("chars") or []):
                if isinstance(entry, dict):
                    glyph = _from_char(entry, kind, index)
                    if glyph:
                        out.append(glyph)
                        placed.append((glyph, entry.get("bounds") or {}))
    flat = payload.get("glyphs")
    if isinstance(flat, list):
        for index, entry in enumerate(flat):
            if isinstance(entry, dict):
                glyph = _from_char(entry, str(entry.get("sectionType") or "caps"), index)
                if glyph:
                    out.append(glyph)
                    placed.append((glyph, entry.get("bounds") or {}))
    _apply_mode(out, mode)
    _assign_rows(placed)
    return out
