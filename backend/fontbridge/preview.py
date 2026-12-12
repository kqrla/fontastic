"""Raster preview of a compiled font.

Uses FreeType through Pillow on the finished binary, so a preview that renders
proves the font loads and shapes in a real engine - not just in our own code.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def render_text(ttf_path: Path, text: str, size: int = 96, padding: int = 28) -> Image.Image:
    font = ImageFont.truetype(str(ttf_path), size)
    probe = ImageDraw.Draw(Image.new("L", (1, 1)))
    left, top, right, bottom = probe.textbbox((0, 0), text, font=font)
    width = max(1, right - left) + 2 * padding
    height = max(1, bottom - top) + 2 * padding
    image = Image.new("L", (width, height), 255)
    draw = ImageDraw.Draw(image)
    draw.text((padding - left, padding - top), text, font=font, fill=0)
    return image


def render_specimen(ttf_path: Path, family: str, samples: list[tuple[str, int]] | None = None) -> Image.Image:
    samples = samples or [
        (family, 64),
        ("Hamburgefonstiv", 84),
        ("Sphinx of black quartz, judge my vow.", 44),
        ("abcdefghijklmnopqrstuvwxyz", 44),
        ("ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789", 44),
    ]
    rendered = [render_text(ttf_path, text, size) for text, size in samples]
    width = max(image.width for image in rendered)
    height = sum(image.height for image in rendered)
    sheet = Image.new("L", (width, height), 255)
    y = 0
    for image in rendered:
        sheet.paste(image, (0, y))
        y += image.height
    return sheet


def render_weight_ramp(variable_path: Path, text: str, weights: list[int] | None = None, size: int = 110) -> Image.Image:
    """Render the variable font at several weights (FreeType variation support)."""
    weights = weights or [400, 500, 600, 700]
    rows: list[Image.Image] = []
    for weight in weights:
        font = ImageFont.truetype(str(variable_path), size)
        try:
            font.set_variation_by_axes([weight])
        except Exception:  # noqa: BLE001, S110 - engine without variation support
            pass
        probe = ImageDraw.Draw(Image.new("L", (1, 1)))
        left, top, right, bottom = probe.textbbox((0, 0), text, font=font)
        width = max(1, right - left) + 40
        height = max(1, bottom - top) + 24
        row = Image.new("L", (width, height), 255)
        draw = ImageDraw.Draw(row)
        draw.text((20 - left, 12 - top), text, font=font, fill=0)
        draw.text((4, 4), str(weight), fill=140)
        rows.append(row)
    sheet = Image.new("L", (max(r.width for r in rows), sum(r.height for r in rows)), 255)
    y = 0
    for row in rows:
        sheet.paste(row, (0, y))
        y += row.height
    return sheet
