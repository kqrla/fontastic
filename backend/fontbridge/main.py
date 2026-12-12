"""fontbridge API.

A backend-only bridge for the fontasy family: it ingests glyphs from the studio
editor, the Figma plugins, vector lettering and raster scans, and compiles a
whole font family - static styles plus a variable font - deterministically.
"""

from __future__ import annotations

import io
import json
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response

from .adapters import RawGlyph, read_source
from .adapters.base import SECTION_TABLE
from .adapters.scan import read_scan_images
from .completion import VisionUnavailable, complete_with_vision
from .config import settings
from .metrics import normalize_glyphs
from .models import BuildRequest, BuildResult, GlyphInput, MetricsOptions, SourceSpec
from .pipeline import EmptySourceError, run_build
from .preview import render_specimen, render_text, render_weight_ramp
from .store import BuildStore
from .trace import TraceOptions

VERSION = "0.1.0"

app = FastAPI(
    title="fontbridge",
    version=VERSION,
    summary="Deterministic font compiler and glyph bridge for the fontasy tools",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = BuildStore(settings.data_dir)


@app.get("/", include_in_schema=False)
def root() -> RedirectResponse:
    return RedirectResponse(url="/docs")


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "version": VERSION,
        "vision": settings.vision_enabled,
        "data_dir": str(settings.data_dir),
    }


@app.get("/api/v1/capabilities")
def capabilities() -> dict[str, Any]:
    return {
        "version": VERSION,
        "sources": ["glyphs", "editor", "plugin", "web", "svg", "scan"],
        "sections": list(SECTION_TABLE),
        "glyph_sets": ["alphabetic", "dingbat"],
        "scripts": ["latin"],
        "pens": ["pen", "vector", "clean", "rough", "crayon", "pencil", "chalk"],
        "formats": ["ttf", "otf", "woff", "woff2"],
        "styles": {"weights": [400, 500, 600, 700], "italic": True},
        "variable": {"axes": ["wght"], "range": [400, 700]},
        "completion": {"deterministic": ["accents", "lookalikes"], "vision": settings.vision_enabled},
        "limits": {"upload_mb": settings.max_upload_mb, "max_side_px": TraceOptions.max_side},
    }


@app.post("/api/v1/build", response_model=BuildResult)
def build(request: BuildRequest) -> BuildResult:
    try:
        return run_build(request, store)
    except EmptySourceError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


def _sections_table(glyphs: list[RawGlyph]) -> list[dict[str, Any]]:
    """The main-branch glyph table: detected characters grouped by row type."""
    sections: dict[str, list[dict[str, Any]]] = {}
    for glyph in glyphs:
        x0, y0, x1, y1 = glyph.outline.bbox()
        sections.setdefault(glyph.section or "caps", []).append({
            "label": glyph.label,
            "unicode": glyph.unicodes[0] if glyph.unicodes else None,
            "path": glyph.outline.to_svg_path(),
            "row": glyph.row,
            "bounds": {"x": round(x0), "y": round(y0), "w": round(x1 - x0), "h": round(y1 - y0)},
        })
    return [{"type": kind, "count": len(chars), "chars": chars} for kind, chars in sections.items()]


@app.post("/api/v1/scan")
async def scan(
    files: list[UploadFile] = File(...),  # noqa: B008 - fastapi dependency idiom
    options: str | None = Form(default=None),
) -> JSONResponse:
    blobs = [await upload.read() for upload in files]
    if not blobs:
        raise HTTPException(status_code=422, detail="no image supplied")
    try:
        opts = json.loads(options) if options else None
    except json.JSONDecodeError as error:
        raise HTTPException(status_code=422, detail="options must be JSON") from error
    glyphs, results = read_scan_images(blobs, opts)
    return JSONResponse({
        "sections": _sections_table(glyphs),
        "scans": [
            {
                "width": result.width,
                "height": result.height,
                "threshold": result.threshold,
                "rows": [
                    {"type": row.type, "count": row.count, "height": row.height}
                    for row in result.rows
                ],
            }
            for result in results
        ],
        "glyphs": [
            {
                "label": glyph.label,
                "unicode": glyph.unicodes[0] if glyph.unicodes else None,
                "path": glyph.outline.to_svg_path(),
                "space": "image",
                "row": glyph.row,
            }
            for glyph in glyphs
        ],
    })


@app.post("/api/v1/build/from-scan", response_model=BuildResult)
async def build_from_scan(
    files: list[UploadFile] = File(...),  # noqa: B008 - fastapi dependency idiom
    family: str = Form(default="Scanned hand"),
    options: str | None = Form(default=None),
    styles: str | None = Form(default=None),
    formats: str = Form(default="ttf,woff2"),
) -> BuildResult:
    blobs = [await upload.read() for upload in files]
    if not blobs:
        raise HTTPException(status_code=422, detail="no image supplied")
    try:
        scan_options = json.loads(options) if options else None
        style_options = json.loads(styles) if styles else None
    except json.JSONDecodeError as error:
        raise HTTPException(status_code=422, detail="options/styles must be JSON") from error

    glyphs, _ = read_scan_images(blobs, scan_options)
    if not glyphs:
        raise HTTPException(status_code=422, detail="no glyphs were detected in the scan")

    request = BuildRequest(
        family=family,
        glyph_set="dingbat" if (scan_options or {}).get("mode") == "dingbat" else "alphabetic",
        sources=[SourceSpec(kind="glyphs", glyphs=[
            GlyphInput(
                label=glyph.label,
                path=glyph.outline.to_svg_path(),
                unicode=glyph.unicodes[0] if glyph.unicodes else None,
                space="image",
                row=glyph.row,
            )
            for glyph in glyphs
        ])],
        styles=style_options or {},
        formats=[fmt.strip() for fmt in formats.split(",") if fmt.strip()],
    )
    return run_build(request, store)


@app.post("/api/v1/complete/vision")
def complete_vision(payload: dict[str, Any]) -> dict[str, Any]:
    glyph_inputs = payload.get("glyphs") or []
    charset = payload.get("charset") or ""
    family = payload.get("family") or "Untitled"
    model = payload.get("model")
    if not glyph_inputs:
        raise HTTPException(status_code=422, detail="glyphs are required as reference")
    if not charset:
        raise HTTPException(status_code=422, detail="charset is required")

    raw = read_source(SourceSpec(
        kind="glyphs",
        glyphs=[GlyphInput(**glyph) for glyph in glyph_inputs],
    ))
    normalized = normalize_glyphs(raw, MetricsOptions(), side_bearing=50)
    try:
        glyphs, diagnostics = complete_with_vision(family, normalized.glyphs, charset, settings, model)
    except VisionUnavailable as error:
        raise HTTPException(status_code=501, detail=str(error)) from error
    return {
        "diagnostics": diagnostics,
        "glyphs": [
            {
                "label": glyph.label,
                "unicode": glyph.unicodes[0] if glyph.unicodes else None,
                "path": glyph.outline.to_svg_path(),
                "space": "image",
            }
            for glyph in glyphs
        ],
    }


def _static_ttf(build_id: str, style: str = "Regular"):
    manifest = store.read_manifest(build_id)
    if manifest is None:
        return None
    files = [item for item in manifest.get("files", []) if item.get("format") == "ttf"]
    files.sort(key=lambda item: ("[" in item["name"], item.get("style") != style))
    for item in files:
        path = store.file_path(build_id, item["name"])
        if path is not None:
            return path
    return None


@app.get("/api/v1/builds")
def list_builds(limit: int = 50) -> dict[str, Any]:
    return {"builds": store.list_builds(limit=limit)}


@app.get("/api/v1/builds/{build_id}")
def get_build(build_id: str) -> dict[str, Any]:
    manifest = store.read_manifest(build_id)
    if manifest is None:
        raise HTTPException(status_code=404, detail="build not found")
    return manifest


@app.get("/api/v1/builds/{build_id}/files/{name}")
def download(build_id: str, name: str) -> FileResponse:
    path = store.file_path(build_id, name)
    if path is None:
        raise HTTPException(status_code=404, detail="file not found")
    return FileResponse(str(path), filename=name)


def _dingbat_samples(manifest: dict[str, Any]) -> list[tuple[str, int]] | None:
    """A dingbat specimen shows its own shapes, not a latin pangram."""
    if manifest.get("glyph_set") != "dingbat":
        return None
    chars = "".join(chr(item["unicode"]) for item in manifest.get("glyphs", []))
    return [(chars[i:i + 16], 72) for i in range(0, min(len(chars), 64), 16)]


@app.get("/api/v1/builds/{build_id}/preview.png")
def preview_png(build_id: str, text: str = "Hamburgefonstiv", size: int = 96, style: str = "Regular") -> Response:
    path = _static_ttf(build_id, style)
    if path is None:
        raise HTTPException(status_code=404, detail="no static ttf in this build")
    manifest = store.read_manifest(build_id) or {}
    if manifest.get("glyph_set") == "dingbat" and text == "Hamburgefonstiv":
        text = "".join(chr(item["unicode"]) for item in manifest.get("glyphs", []))[:24]
    image = render_text(path, text[:120], max(12, min(size, 400)))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return Response(buffer.getvalue(), media_type="image/png")


@app.get("/api/v1/builds/{build_id}/preview-sheet.png")
def preview_sheet(build_id: str, style: str = "Regular") -> Response:
    path = _static_ttf(build_id, style)
    if path is None:
        raise HTTPException(status_code=404, detail="no static ttf in this build")
    manifest = store.read_manifest(build_id) or {}
    image = render_specimen(path, str(manifest.get("family") or "specimen"), _dingbat_samples(manifest))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return Response(buffer.getvalue(), media_type="image/png")


@app.get("/api/v1/builds/{build_id}/weights.png")
def weights_png(build_id: str, text: str = "HOn0", size: int = 110) -> Response:
    manifest = store.read_manifest(build_id)
    if manifest is None:
        raise HTTPException(status_code=404, detail="build not found")
    variable = [item for item in manifest.get("files", [])
                if item.get("format") == "ttf" and "[" in item["name"]]
    if not variable:
        raise HTTPException(status_code=404, detail="no variable font in this build")
    path = store.file_path(build_id, variable[0]["name"])
    if path is None:
        raise HTTPException(status_code=404, detail="file not found")
    image = render_weight_ramp(path, text[:60], size=max(24, min(size, 220)))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return Response(buffer.getvalue(), media_type="image/png")


@app.get("/api/v1/builds/{build_id}/specimen.svg")
def specimen(build_id: str) -> Response:
    path = store.file_path(build_id, "specimen.svg")
    if path is None:
        raise HTTPException(status_code=404, detail="specimen not found")
    return Response(path.read_text(encoding="utf-8"), media_type="image/svg+xml")
