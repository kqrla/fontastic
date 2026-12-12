"""Glyph completion: deterministic first, vision model optionally.

Two deterministic passes need no model at all:

* accents   - precomposed Latin letters composed from a base + combining mark
              that the designer already drew (unicodedata decides the pairs)
* lookalikes - copy an existing letter into a missing twin (O -> 0, l -> 1)

The vision pass is off unless `FONTBRIDGE_VISION_BASE_URL` and
`FONTBRIDGE_VISION_API_KEY` are set.  It asks an image model for a lettering
sheet in the style of the drawn glyphs, then runs that raster through the same
deterministic tracer every scan goes through.
"""

from __future__ import annotations

import base64
import io
import json
import unicodedata
import urllib.request
import uuid
from typing import Any

from .adapters.base import RawGlyph
from .config import Settings
from .geometry import Outline, parse_svg_path
from .metrics import NormalizedGlyph
from .rasterize import specimen_strip
from .trace import TraceOptions, trace_image

LOOKALIKES: dict[str, tuple[str, float]] = {
    "0": ("O", 0.94),
    "1": ("l", 1.0),
    "5": ("S", 1.0),
    "2": ("Z", 1.0),
    "8": ("B", 1.0),
    "9": ("g", 1.0),
}


def _by_codepoint(glyphs: list[NormalizedGlyph]) -> dict[int, NormalizedGlyph]:
    return {cp: glyph for glyph in glyphs for cp in glyph.unicodes}


def derive_lookalikes(glyphs: list[NormalizedGlyph]) -> list[NormalizedGlyph]:
    existing = _by_codepoint(glyphs)
    derived: list[NormalizedGlyph] = []
    for target, (source, scale) in LOOKALIKES.items():
        target_cp = ord(target)
        if target_cp in existing:
            continue
        source_glyph = existing.get(ord(source))
        if source_glyph is None:
            continue
        outline = source_glyph.outline.transform((1, 0, 0, scale, 0, 0))
        derived.append(NormalizedGlyph(
            label=target,
            unicodes=[target_cp],
            outline=outline,
            advance=source_glyph.advance,
        ))
    return derived


def compose_accents(glyphs: list[NormalizedGlyph], limit: int = 512) -> list[NormalizedGlyph]:
    existing = _by_codepoint(glyphs)
    composed: list[NormalizedGlyph] = []
    for cp in range(0xC0, 0x2C0):
        if cp in existing:
            continue
        char = chr(cp)
        decomposition = unicodedata.decomposition(char)
        if not decomposition or decomposition.startswith("<"):
            continue
        parts = decomposition.split()
        if len(parts) != 2:
            continue
        try:
            base_cp, mark_cp = int(parts[0], 16), int(parts[1], 16)
        except ValueError:
            continue
        base = existing.get(base_cp)
        mark = existing.get(mark_cp)
        if base is None or mark is None:
            continue
        base_box = base.outline.bbox()
        mark_box = mark.outline.bbox()
        base_center = (base_box[0] + base_box[2]) / 2
        mark_center = (mark_box[0] + mark_box[2]) / 2
        gap = (base_box[3] - base_box[1]) * 0.02
        placed_mark = mark.outline.translate(
            base_center - mark_center,
            base_box[3] + gap - mark_box[1],
        )
        merged = Outline(base.outline.contours + placed_mark.contours)
        composed.append(NormalizedGlyph(
            label=char,
            unicodes=[cp],
            outline=merged,
            advance=base.advance,
        ))
        if len(composed) >= limit:
            break
    return composed


# --------------------------------------------------------------------------
# optional vision pass
# --------------------------------------------------------------------------


class VisionUnavailable(RuntimeError):
    pass


def _post_multipart(url: str, fields: dict[str, str], files: dict[str, tuple[str, bytes, str]],
                    headers: dict[str, str], timeout: float) -> dict[str, Any]:
    boundary = f"----fontbridge{uuid.uuid4().hex}"
    body = bytearray()
    for key, value in fields.items():
        body += f"--{boundary}\r\nContent-Disposition: form-data; name=\"{key}\"\r\n\r\n{value}\r\n".encode()
    for key, (filename, content, content_type) in files.items():
        body += (
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"{key}\"; filename=\"{filename}\"\r\n"
            f"Content-Type: {content_type}\r\n\r\n"
        ).encode()
        body += content + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    request = urllib.request.Request(  # noqa: S310 - configured provider url
        url,
        data=bytes(body),
        headers={**headers, "Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:  # noqa: S310 - configured provider
        return json.loads(response.read().decode("utf-8"))


def _reference_sheet(glyphs: list[NormalizedGlyph], upm: int = 1000):
    outlines = {cp: glyph.outline for glyph in glyphs for cp in glyph.unicodes}
    sample = "".join(chr(cp) for cp in sorted(outlines) if 32 < cp < 0x250)[:24]
    return specimen_strip(sample or "Aa", outlines, upm=upm, size=128)


def complete_with_vision(
    family: str,
    glyphs: list[NormalizedGlyph],
    charset: str,
    settings: Settings,
    model: str | None = None,
) -> tuple[list[RawGlyph], dict[str, Any]]:
    if not settings.vision_enabled:
        raise VisionUnavailable(
            "vision completion is not configured; set FONTBRIDGE_VISION_BASE_URL and "
            "FONTBRIDGE_VISION_API_KEY, or use the deterministic passes"
        )
    if not charset:
        raise VisionUnavailable("charset is empty")

    reference = _reference_sheet(glyphs)
    buffer = io.BytesIO()
    reference.save(buffer, format="PNG")

    prompt = (
        "Hand-lettered alphabet sheet, black ink on plain white paper, no guide lines, "
        "no shading, high contrast, consistent letterforms in the same style as the "
        f"reference image. One single row, evenly spaced, containing exactly these "
        f"characters in this order: {' '.join(charset)}"
    )
    payload = _post_multipart(
        f"{settings.vision_base_url}/images/edits",
        {
            "model": model or settings.vision_image_model or settings.vision_model,
            "prompt": prompt,
            "size": "1024x1024",
            "response_format": "b64_json",
        },
        {"image": ("reference.png", buffer.getvalue(), "image/png")},
        {"Authorization": f"Bearer {settings.vision_api_key}"},
        settings.vision_timeout,
    )

    data = (payload.get("data") or [{}])[0]
    if data.get("b64_json"):
        image_bytes = base64.b64decode(data["b64_json"])
    elif data.get("url"):
        with urllib.request.urlopen(data["url"], timeout=settings.vision_timeout) as response:  # noqa: S310
            image_bytes = response.read()
    else:
        raise VisionUnavailable(f"vision provider returned no image: {json.dumps(payload)[:400]}")

    from PIL import Image

    traced = trace_image(Image.open(io.BytesIO(image_bytes)), TraceOptions(mode="alphabetic"))
    ordered = [glyph for row in traced.rows for glyph in row.glyphs]
    glyphs_out: list[RawGlyph] = []
    for char, traced_glyph in zip(charset, ordered, strict=False):
        outline = parse_svg_path(traced_glyph.path)
        if outline.is_empty():
            continue
        outline = outline.translate(traced_glyph.bounds["x"], traced_glyph.bounds["y"])
        glyphs_out.append(RawGlyph(
            label=char,
            outline=outline,
            space="image",
            unicodes=[ord(char)],
            source="vision",
        ))

    diagnostics = {
        "provider": settings.vision_base_url,
        "requested": len(charset),
        "traced": len(ordered),
        "returned": len(glyphs_out),
        "rows": len(traced.rows),
    }
    return glyphs_out, diagnostics
