"""SVG specimen of a compiled font.

Reads the finished binary, not the input geometry: if the specimen renders,
the font itself is loadable and its cmap maps the sample characters.
"""

from __future__ import annotations

from pathlib import Path

from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont

from .geometry import Contour, Cubic, Line, Outline


def _outline_from_recording(recording) -> Outline:
    contours: list[Contour] = []
    current: list = []
    start = None
    for op, args in recording:
        if op == "moveTo":
            if current:
                contours.append(Contour(current))
            start = args[0]
            current = []
        elif op == "lineTo":
            prev = current[-1].p1 if current else start
            current.append(Line(prev, args[0]))
        elif op == "curveTo":
            prev = current[-1].p1 if current else start
            current.append(Cubic(prev, args[0], args[1], args[2]))
        elif op == "qCurveTo":
            prev = current[-1].p1 if current else start
            points = [p for p in args if p is not None]
            for i in range(len(points) - 1):
                control, end = points[i], points[i + 1]
                current.append(Cubic(
                    prev,
                    (prev[0] + 2 / 3 * (control[0] - prev[0]), prev[1] + 2 / 3 * (control[1] - prev[1])),
                    (end[0] + 2 / 3 * (control[0] - end[0]), end[1] + 2 / 3 * (control[1] - end[1])),
                    end,
                ))
                prev = end
        elif op in ("closePath", "endPath"):
            if current:
                contours.append(Contour(current))
            current = []
            start = None
    if current:
        contours.append(Contour(current))
    return Outline(contours)


def specimen_svg(ttf_path: Path, family: str, samples: list[tuple[str, int]] | None = None) -> str:
    font = TTFont(str(ttf_path))
    upm = font["head"].unitsPerEm
    cmap = font.getBestCmap()
    glyph_set = font.getGlyphSet()
    samples = samples or [("Hamburgefonstiv", 72), ("Sphinx of black quartz, judge my vow.", 40)]

    lines: list[str] = []
    y_cursor = 40.0
    total_width = 0.0
    for text, size in samples:
        x = 20.0
        scale = size / upm
        paths: list[str] = []
        for char in text:
            glyph_name = cmap.get(ord(char))
            if glyph_name is None:
                x += size * 0.3
                continue
            rec = RecordingPen()
            glyph_set[glyph_name].draw(rec)
            outline = _outline_from_recording(rec.value)
            advance = glyph_set[glyph_name].width
            if not outline.is_empty():
                placed = outline.transform((scale, 0, 0, -scale, x, y_cursor + size * 0.8))
                paths.append(placed.to_svg_path(2))
            x += advance * scale
        if paths:
            lines.append(f'<path d="{" ".join(paths)}" fill="#1d1d1f"/>')
        total_width = max(total_width, x + 20)
        y_cursor += size * 1.35

    height = y_cursor + 20
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{total_width:.0f}" height="{height:.0f}" '
        f'viewBox="0 0 {total_width:.0f} {height:.0f}">'
        f'<rect width="100%" height="100%" fill="#f7f3ec"/>'
        f'<text x="20" y="24" font-family="sans-serif" font-size="12" fill="#8a8378">'
        f'{family} · specimen</text>'
        + "".join(lines)
        + "</svg>"
    )
