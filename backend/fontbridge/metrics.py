"""Bring glyphs from every source into one metric system.

Adapters hand over glyphs either in font units (already baseline aligned) or
in image pixels (y down, arbitrary scale).  This module measures the set,
scales every source group so cap height lands on the requested value, aligns
baselines, and computes the vertical metrics the builder writes into the font.

A scan sheet can hold several rows of letters; each row is its own baseline
(the designer wrote on separate lines), so rows are aligned independently.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from .adapters import RawGlyph
from .geometry import Outline, normalize_winding
from .models import MetricsOptions

UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
LOWERCASE = "abcdefghijklmnopqrstuvwxyz"
DIGITS = "0123456789"
X_HEIGHT_CHARS = "acemnorsuvwxz"
ASCENDER_CHARS = "bdfhklt"
DESCENDER_CHARS = "gjpqy"


@dataclass
class NormalizedGlyph:
    label: str
    unicodes: list[int]
    outline: Outline
    advance: float


@dataclass
class FontMetrics:
    units_per_em: int
    cap_height: float
    x_height: float
    ascender: float
    descender: float


@dataclass
class NormalizeResult:
    glyphs: list[NormalizedGlyph]
    metrics: FontMetrics
    warnings: list[str] = field(default_factory=list)


def _median(values: list[float]) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    return ordered[len(ordered) // 2]


def _is_letter(glyph: RawGlyph) -> bool:
    return bool(glyph.unicodes) and any(chr(cp) in UPPERCASE + DIGITS for cp in glyph.unicodes)


def _row_baselines(entries: list[tuple[RawGlyph, tuple[float, float, float, float]]]) -> dict[object, float]:
    """Baseline per detected row; a lone group gets one global baseline."""
    rows: dict[object, list[tuple[RawGlyph, tuple[float, float, float, float]]]] = {}
    for glyph, box in entries:
        rows.setdefault(glyph.row if glyph.row is not None else 0, []).append((glyph, box))

    baselines: dict[object, float] = {}
    for key, members in rows.items():
        heights = [box[3] - box[1] for _, box in members]
        tallest = max(heights) if heights else 0.0
        tall = [(g, b) for g, b in members if tallest and (b[3] - b[1]) >= tallest * 0.72] or members
        baselines[key] = _median([box[1] for _, box in tall])
    return baselines


def _cap_reference(entries: list[tuple[RawGlyph, tuple[float, float, float, float]]], baselines: dict[object, float]) -> float:
    per_row: dict[object, list[float]] = {}
    for glyph, box in entries:
        key = glyph.row if glyph.row is not None else 0
        if not _is_letter(glyph):
            continue
        per_row.setdefault(key, []).append(box[3] - baselines.get(key, 0.0))
    candidates = [_median(values) for values in per_row.values() if values]
    if candidates:
        return _median(candidates)
    tops = [box[3] - baselines.get(glyph.row if glyph.row is not None else 0, 0.0) for glyph, box in entries]
    return _median(tops)


def normalize_glyphs(
    raw: list[RawGlyph],
    options: MetricsOptions,
    side_bearing: float,
) -> NormalizeResult:
    upm = float(options.units_per_em)
    target_cap = float(options.cap_height)

    groups: dict[str, list[RawGlyph]] = {"font": [], "image": []}
    for glyph in raw:
        groups["image" if glyph.space == "image" else "font"].append(glyph)

    warnings: list[str] = []
    normalized: list[NormalizedGlyph] = []
    seen: dict[int, str] = {}

    for space, group in groups.items():
        if not group:
            continue
        image_space = space == "image"
        prepared = [
            glyph.outline.transform((1, 0, 0, -1, 0, 0)) if image_space else glyph.outline
            for glyph in group
        ]
        entries = [(glyph, outline.true_bbox(0.5)) for glyph, outline in zip(group, prepared, strict=True)]
        baselines = _row_baselines(entries) if image_space else {0: 0.0}
        cap_reference = _cap_reference(entries, baselines) if image_space else _cap_reference(entries, {0: 0.0})
        if cap_reference <= 0:
            cap_reference = max((box[3] - box[1]) for _, box in entries) or 1.0
        scale = target_cap / cap_reference

        for glyph, outline, (_, box) in zip(group, prepared, entries, strict=True):
            ink_width = box[2] - box[0]
            if ink_width <= 0:
                continue
            baseline = baselines.get(glyph.row if glyph.row is not None else 0, 0.0)
            tx = -box[0] * scale + side_bearing
            ty = -baseline * scale
            placed = normalize_winding(outline.transform((scale, 0, 0, scale, tx, ty)))

            if glyph.advance:
                advance = float(glyph.advance) * scale
            else:
                advance = ink_width * scale + 2 * side_bearing
            advance = max(advance, ink_width * scale + 2 * side_bearing * 0.4)

            unicodes = glyph.unicodes or []
            if not unicodes:
                warnings.append(f"glyph '{glyph.label}' has no unicode mapping and was skipped")
                continue
            warnings.extend(
                f"duplicate glyph for U+{cp:04X}: kept {seen[cp]}, dropped '{glyph.label}'"
                for cp in unicodes
                if cp in seen
            )
            unicodes = [cp for cp in unicodes if cp not in seen]
            if not unicodes:
                continue
            for cp in unicodes:
                seen[cp] = glyph.label
            normalized.append(NormalizedGlyph(
                label=glyph.label,
                unicodes=unicodes,
                outline=placed,
                advance=advance,
            ))

    metrics = _vertical_metrics(normalized, options, upm, target_cap)
    normalized.sort(key=lambda g: min(g.unicodes))
    return NormalizeResult(glyphs=normalized, metrics=metrics, warnings=warnings)


def _vertical_metrics(glyphs: list[NormalizedGlyph], options: MetricsOptions, upm: float, target_cap: float) -> FontMetrics:
    x_tops = [g.outline.true_bbox(0.5)[3] for g in glyphs if any(chr(cp) in X_HEIGHT_CHARS for cp in g.unicodes)]
    asc_tops = [g.outline.true_bbox(0.5)[3] for g in glyphs if any(chr(cp) in ASCENDER_CHARS for cp in g.unicodes)]
    desc_bottoms = [g.outline.true_bbox(0.5)[1] for g in glyphs if any(chr(cp) in DESCENDER_CHARS for cp in g.unicodes)]

    x_height = options.x_height if options.x_height is not None else (_median(x_tops) or target_cap * 0.5)
    ascender = options.ascender if options.ascender is not None else max(target_cap, max(asc_tops, default=target_cap))
    descender = options.descender if options.descender is not None else min(-0.2 * upm, min(desc_bottoms, default=-0.2 * upm))

    return FontMetrics(
        units_per_em=int(upm),
        cap_height=round(target_cap, 1),
        x_height=round(max(0.0, x_height), 1),
        ascender=round(ascender, 1),
        descender=round(descender, 1),
    )
