"""Build orchestration: sources -> normalised glyphs -> font family -> manifest."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from .adapters import RawGlyph, read_source
from .adapters.base import DINGBAT_BASE
from .builder import (
    BuildOptions,
    StylePlan,
    build_family,
    cleanup_masters,
    glyph_name_for,
    sha256_of,
)
from .completion import compose_accents, derive_lookalikes
from .metrics import normalize_glyphs
from .models import BuildFile, BuildMetrics, BuildRequest, BuildResult, GlyphReport
from .specimen import specimen_svg
from .store import BuildStore

BASIC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"


class EmptySourceError(ValueError):
    pass


def _assign_dingbat_unicodes(raw: list[RawGlyph], start: int = DINGBAT_BASE) -> None:
    """A dingbat set has no alphabetic labels: map each shape to the PUA in order."""
    next_cp = start
    for glyph in raw:
        if glyph.unicodes:
            continue
        glyph.unicodes = [next_cp]
        next_cp += 1


def _dingbat_samples(glyphs) -> list[tuple[str, int]]:
    chars = "".join(chr(cp) for cp in sorted({cp for glyph in glyphs for cp in glyph.unicodes}))
    return [(chars[i:i + 16], 72) for i in range(0, min(len(chars), 64), 16)]


def run_build(request: BuildRequest, store: BuildStore) -> BuildResult:
    raw = []
    for spec in request.sources:
        raw.extend(read_source(spec))
    if not raw:
        raise EmptySourceError("no drawable glyphs were found in the supplied sources")

    dingbat = request.glyph_set == "dingbat"
    if dingbat:
        _assign_dingbat_unicodes(raw)

    normalized = normalize_glyphs(raw, request.metrics, request.styles.side_bearing)
    glyphs = normalized.glyphs
    if not glyphs:
        raise EmptySourceError("the sources produced no glyph with a unicode mapping")
    warnings = list(normalized.warnings)

    if request.derive:
        derived = derive_lookalikes(glyphs) + compose_accents(glyphs)
        if derived:
            glyphs = glyphs + derived
            warnings.append(f"derived {len(derived)} glyph(s) deterministically")

    build_id, workdir = store.create()
    plan = StylePlan(
        weights=request.styles.weights,
        italic=request.styles.italic,
        bold_offset=request.styles.bold_offset,
        side_bearing=request.styles.side_bearing,
    )
    options = BuildOptions(
        family=request.family,
        version=request.version,
        designer=request.designer,
        license=request.license,
        description=request.description,
        formats=request.formats,
        variable=request.variable,
    )

    outcome = build_family(glyphs, normalized.metrics, plan, options, workdir)
    cleanup_masters(workdir)

    specimen_path = _write_specimen(
        workdir, outcome.files, request.family, _dingbat_samples(glyphs) if dingbat else None,
    )

    files = [
        BuildFile(
            name=item.name,
            style=item.style,
            weight=item.weight,
            italic=item.italic,
            format=item.format,
            bytes=item.path.stat().st_size,
            sha256=sha256_of(item.path),
            url=f"/api/v1/builds/{build_id}/files/{item.name}",
        )
        for item in outcome.files
    ]

    coverage_labels = sorted({chr(cp) for glyph in glyphs for cp in glyph.unicodes if cp >= 32})
    if dingbat:
        coverage = {
            "labels": coverage_labels,
            "dingbats": [ch for ch in coverage_labels if ord(ch) >= DINGBAT_BASE],
        }
    else:
        coverage = {
            "labels": coverage_labels,
            "missing_basic": [ch for ch in BASIC if ch not in coverage_labels],
        }

    glyph_report = [
        GlyphReport(
            label=chr(min(glyph.unicodes)),
            unicode=min(glyph.unicodes),
            name=glyph_name_for(min(glyph.unicodes)),
            advance=round(glyph.advance),
            contours=len(glyph.outline.contours),
        )
        for glyph in glyphs
    ]

    result = BuildResult(
        build_id=build_id,
        family=request.family,
        created_at=datetime.now(UTC).isoformat(timespec="seconds"),
        glyph_set=request.glyph_set,
        metrics=BuildMetrics(
            units_per_em=normalized.metrics.units_per_em,
            cap_height=normalized.metrics.cap_height,
            x_height=normalized.metrics.x_height,
            ascender=normalized.metrics.ascender,
            descender=normalized.metrics.descender,
        ),
        glyphs=glyph_report,
        coverage=coverage,
        files=files,
        variable_fonts=[
            {
                "name": info["name"],
                "axes": info["axes"],
                "url": f"/api/v1/builds/{build_id}/files/{info['name']}",
            }
            for info in outcome.variable
        ],
        specimen_url=f"/api/v1/builds/{build_id}/specimen.svg",
        manifest_url=f"/api/v1/builds/{build_id}",
        warnings=warnings,
    )

    manifest: dict[str, Any] = result.model_dump()
    manifest["specimen_file"] = specimen_path.name if specimen_path else None
    store.write_manifest(build_id, manifest)
    return result


def _write_specimen(workdir: Path, files, family: str, samples: list[tuple[str, int]] | None = None) -> Path | None:
    candidates = [item.path for item in files if item.format == "ttf" and item.style == "Regular"]
    if not candidates:
        candidates = [item.path for item in files if item.format == "ttf"]
    if not candidates:
        return None
    try:
        svg = specimen_svg(candidates[0], family, samples)
    except Exception:  # noqa: BLE001 - a specimen must never fail a build
        return None
    path = workdir / "specimen.svg"
    path.write_text(svg, encoding="utf-8")
    return path


def load_manifest(store: BuildStore, build_id: str) -> dict[str, Any] | None:
    return store.read_manifest(build_id)


def manifest_json(manifest: dict[str, Any]) -> str:
    return json.dumps(manifest, indent=2)
