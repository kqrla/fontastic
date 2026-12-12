"""Minimal outline rasteriser (PIL, even-odd nesting).

Used for specimen previews and as the reference sheet handed to a vision model.
No external rasteriser, no font shaping: just our own contours.
"""

from __future__ import annotations

from PIL import Image, ImageDraw

from .geometry import Outline, nesting_depths


def outline_to_image(
    outline: Outline,
    width: int = 512,
    height: int = 512,
    margin: float = 0.06,
    background: int = 255,
) -> Image.Image:
    image = Image.new("L", (width, height), background)
    if outline.is_empty():
        return image
    x0, y0, x1, y1 = outline.bbox()
    span_x = max(x1 - x0, 1e-6)
    span_y = max(y1 - y0, 1e-6)
    usable_w = width * (1 - 2 * margin)
    usable_h = height * (1 - 2 * margin)
    scale = min(usable_w / span_x, usable_h / span_y)
    offset_x = (width - span_x * scale) / 2 - x0 * scale
    offset_y = (height - span_y * scale) / 2

    draw = ImageDraw.Draw(image)
    depths = nesting_depths(outline)
    contours = [c for c in outline.contours if c.segments]
    for contour, depth in zip(contours, depths, strict=False):
        points = [
            (px * scale + offset_x, height - (py * scale + offset_y))
            for px, py in contour.flatten(0.8)
        ]
        if len(points) < 3:
            continue
        draw.polygon(points, fill=0 if depth % 2 == 0 else background)
    return image


def specimen_strip(text: str, glyphs: dict[int, Outline], upm: int = 1000, size: int = 96, pad: int = 24) -> Image.Image:
    """Lay glyphs out by their own advances and rasterise a single line."""
    advances = {cp: (outline.bbox()[2] - outline.bbox()[0]) + upm * 0.1 for cp, outline in glyphs.items()}
    total = sum(advances.get(ord(ch), upm * 0.3) for ch in text)
    scale = size / upm
    width = max(1, int(total * scale) + 2 * pad)
    height = int(size * 1.6) + 2 * pad
    image = Image.new("L", (width, height), 255)
    draw = ImageDraw.Draw(image)

    x = pad
    baseline = pad + size
    for ch in text:
        outline = glyphs.get(ord(ch))
        advance = advances.get(ord(ch), upm * 0.3)
        if outline is not None:
            for contour in outline.contours:
                points = [(x + px * scale, baseline - py * scale) for px, py in contour.flatten(0.8)]
                if len(points) >= 3:
                    draw.polygon(points, fill=0)
        x += advance * scale
    return image
