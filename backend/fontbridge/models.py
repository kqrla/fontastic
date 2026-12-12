"""Request/response schemas for the fontbridge API."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

Format = Literal["ttf", "otf", "woff", "woff2"]
SourceKind = Literal["glyphs", "editor", "plugin", "web", "svg", "scan"]
GlyphSet = Literal["alphabetic", "dingbat"]
Script = Literal["latin"]


class GlyphInput(BaseModel):
    """One glyph, already vectorised."""

    label: str = Field(description="Character label, e.g. 'A', 'a', '0' or 'S01'")
    path: str = Field(description="SVG path data")
    unicode: int | None = None
    advance: float | None = None
    space: Literal["font", "image"] = "font"
    row: int | None = Field(default=None, description="Source row index, used to align baselines per line")
    bounds: dict[str, float] | None = Field(
        default=None, description="Source bounding box for image-space paths (x, y, w, h)"
    )


class SourceSpec(BaseModel):
    kind: SourceKind
    glyphs: list[GlyphInput] | None = None
    document: dict[str, Any] | None = Field(default=None, description="Raw source document")
    files: dict[str, str] | None = Field(default=None, description="filename -> file contents (svg/zip as base64)")
    options: dict[str, Any] | None = None
    pen: str | None = Field(
        default=None,
        description="Pen/texture the source was drawn with (studio pen/vector, standalone clean/rough/crayon/pencil/chalk)",
    )


class StyleOptions(BaseModel):
    weights: list[int] = Field(default_factory=lambda: [400, 500, 600, 700])
    italic: bool = True
    bold_offset: float = Field(default=30.0, description="Outline offset in font units at weight 700")
    side_bearing: float = Field(default=50.0, description="Left/right side bearing in font units")


class MetricsOptions(BaseModel):
    units_per_em: int = 1000
    cap_height: float = 700.0
    x_height: float | None = None
    ascender: float | None = None
    descender: float | None = None


class VisionOptions(BaseModel):
    enabled: bool = False
    charset: str | None = Field(default=None, description="Characters to complete, e.g. 'ABCabc012'")
    model: str | None = None


class BuildRequest(BaseModel):
    family: str = "Untitled"
    designer: str = ""
    version: str = "0.1"
    license: str = ""
    description: str = ""
    sources: list[SourceSpec]
    glyph_set: GlyphSet = Field(
        default="alphabetic",
        description="alphabetic maps labels to characters; dingbat maps every shape to the private use area",
    )
    script: Script = Field(default="latin", description="Writing system; only latin is bridged for now")
    styles: StyleOptions = Field(default_factory=StyleOptions)
    metrics: MetricsOptions = Field(default_factory=MetricsOptions)
    formats: list[Format] = Field(default_factory=lambda: ["ttf", "woff2"])
    variable: bool = True
    derive: bool = Field(default=False, description="Deterministically derive obvious lookalikes (O->0, l->1)")


class BuildFile(BaseModel):
    name: str
    style: str
    weight: int
    italic: bool
    format: str
    bytes: int
    sha256: str
    url: str


class AxisInfo(BaseModel):
    tag: str
    min: float
    default: float
    max: float


class VariableFontInfo(BaseModel):
    name: str
    axes: list[AxisInfo]
    url: str


class GlyphReport(BaseModel):
    label: str
    unicode: int
    name: str
    advance: int
    contours: int


class BuildMetrics(BaseModel):
    units_per_em: int
    cap_height: float
    x_height: float
    ascender: float
    descender: float


class BuildResult(BaseModel):
    build_id: str
    family: str
    created_at: str
    glyph_set: GlyphSet = "alphabetic"
    metrics: BuildMetrics
    glyphs: list[GlyphReport]
    coverage: dict[str, list[str]]
    files: list[BuildFile]
    variable_fonts: list[VariableFontInfo] = Field(default_factory=list)
    specimen_url: str | None = None
    manifest_url: str
    warnings: list[str] = Field(default_factory=list)


class ScanRequest(BaseModel):
    options: dict[str, Any] | None = None


class ScanResponse(BaseModel):
    width: int
    height: int
    threshold: int
    rows: list[dict[str, Any]]
    glyphs: list[dict[str, Any]]
