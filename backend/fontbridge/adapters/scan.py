"""Adapter: raster scans (fontasy / fontasy_fork) -> vector glyphs."""

from __future__ import annotations

import io
from typing import Any

from PIL import Image, ImageSequence

from ..geometry import parse_svg_path
from ..trace import TraceOptions, TraceResult, trace_image
from .base import RawGlyph

_DINGBAT_BASE = 0xE000


def _options(raw: dict[str, Any] | None) -> TraceOptions:
    if not raw:
        return TraceOptions()
    allowed = {field: raw[field] for field in raw if field in TraceOptions.__dataclass_fields__}
    return TraceOptions(**allowed)


def read_scan_images(images: list[bytes], options: dict[str, Any] | None = None) -> tuple[list[RawGlyph], list[TraceResult]]:
    opts = _options(options)
    glyphs: list[RawGlyph] = []
    results: list[TraceResult] = []
    dingbat_index = 0

    for blob in images:
        image = Image.open(io.BytesIO(blob))
        frames = [frame.copy() for frame in ImageSequence.Iterator(image)] if getattr(image, "n_frames", 1) > 1 else [image]
        for frame in frames:
            result = trace_image(frame, opts)
            results.append(result)
            for row_index, row in enumerate(result.rows):
                for traced in row.glyphs:
                    outline = parse_svg_path(traced.path)
                    if outline.is_empty():
                        continue
                    outline = outline.translate(traced.bounds["x"], traced.bounds["y"])
                    if traced.section_type == "dingbat":
                        unicodes = [_DINGBAT_BASE + dingbat_index]
                        dingbat_index += 1
                    else:
                        from .base import unicodes_for_label

                        unicodes = unicodes_for_label(traced.label, section=traced.section_type, index=traced.index)
                    glyphs.append(RawGlyph(
                        label=traced.label,
                        outline=outline,
                        space="image",
                        unicodes=unicodes,
                        row=row_index,
                        source="scan",
                    ))
    return glyphs, results
