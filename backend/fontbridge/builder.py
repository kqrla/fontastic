"""Deterministic font compiler.

One skeleton per glyph (cubic -> quadratic, converted exactly once) feeds every
master.  Weights are produced by offsetting the skeleton along point normals,
italics by shearing it.  Because every master keeps the same point structure,
fontTools can interpolate them into a real variable font (fvar + gvar), and the
static styles are instanced from that same variable font so they can never
drift apart.
"""

from __future__ import annotations

import hashlib
import math
import os
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path

from fontTools.designspaceLib import (
    AxisDescriptor,
    DesignSpaceDocument,
    InstanceDescriptor,
    SourceDescriptor,
)
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.roundTools import otRound
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
from fontTools.varLib import build as varlib_build
from fontTools.varLib.instancer import instantiateVariableFont

from .geometry import Outline, QuadOutline, to_quadratic
from .metrics import FontMetrics, NormalizedGlyph

# reproducible builds: fixed creation date (seconds since 1904-01-01)
FIXED_DATE = 3786825600  # 2024-01-01T00:00:00Z
ITALIC_ANGLE = -12.0

WEIGHT_NAMES = {
    100: "Thin",
    200: "ExtraLight",
    300: "Light",
    400: "Regular",
    500: "Medium",
    600: "SemiBold",
    700: "Bold",
    800: "ExtraBold",
    900: "Black",
}


@dataclass
class StylePlan:
    weights: list[int] = field(default_factory=lambda: [400, 500, 600, 700])
    italic: bool = True
    bold_offset: float = 30.0
    side_bearing: float = 50.0


@dataclass
class BuildOptions:
    family: str
    version: str = "0.1"
    designer: str = ""
    license: str = ""
    description: str = ""
    formats: list[str] = field(default_factory=lambda: ["ttf", "woff2"])
    variable: bool = True


@dataclass
class BuiltFile:
    path: Path
    name: str
    style: str
    weight: int
    italic: bool
    format: str


@dataclass
class BuildOutcome:
    files: list[BuiltFile]
    variable: list[dict]
    glyph_count: int


# --------------------------------------------------------------------------
# naming
# --------------------------------------------------------------------------


def weight_name(weight: int) -> str:
    return WEIGHT_NAMES.get(weight, f"W{weight}")


def style_name(weight: int, italic: bool) -> str:
    base = weight_name(weight)
    if italic:
        return "Italic" if base == "Regular" else f"{base} Italic"
    return base


def _legacy_names(family: str, weight: int, italic: bool) -> tuple[str, str, str, str]:
    """(nameID1, nameID2, nameID16, nameID17) following RIBBI conventions."""
    base = weight_name(weight)
    if weight in (400, 700):
        legacy_family = family
        if weight == 700:
            legacy_style = "Bold Italic" if italic else "Bold"
        else:
            legacy_style = "Italic" if italic else "Regular"
    else:
        legacy_family = f"{family} {base}"
        legacy_style = "Italic" if italic else "Regular"
    typographic_family = family
    typographic_style = style_name(weight, italic)
    return legacy_family, legacy_style, typographic_family, typographic_style


def _ps_name(family: str, weight: int, italic: bool) -> str:
    clean = "".join(ch for ch in family if ch.isalnum() or ch in "-_")
    return f"{clean}-{style_name(weight, italic).replace(' ', '')}"


# --------------------------------------------------------------------------
# masters
# --------------------------------------------------------------------------


@dataclass
class _Glyph:
    name: str
    unicodes: list[int]
    skeleton: QuadOutline
    advance: float


def _glyph_order(glyphs: list[_Glyph]) -> list[str]:
    return [".notdef", "space", *sorted({g.name for g in glyphs})]


def _embolden_amount(weight: int, bold_offset: float) -> float:
    amount = bold_offset * (weight - 400) / 300.0
    return max(-bold_offset * 0.6, min(bold_offset * 1.6, amount))


def _prepare_glyphs(glyphs: list[NormalizedGlyph], upm: int) -> list[_Glyph]:
    prepared: list[_Glyph] = []
    used: set[str] = set()
    for glyph in glyphs:
        name = _glyph_name(glyph)
        base = name
        counter = 1
        while name in used:
            counter += 1
            name = f"{base}.{counter}"
        used.add(name)
        prepared.append(_Glyph(
            name=name,
            unicodes=glyph.unicodes,
            skeleton=to_quadratic(glyph.outline, max_err=max(0.4, upm / 1666)),
            advance=glyph.advance,
        ))
    return prepared


def glyph_name_for(cp: int) -> str:
    from fontTools.agl import UV2AGL

    return UV2AGL.get(cp, f"uni{cp:04X}" if cp <= 0xFFFF else f"u{cp:05X}")


def _glyph_name(glyph: NormalizedGlyph) -> str:
    return glyph_name_for(min(glyph.unicodes))


def _master(
    glyphs: list[_Glyph],
    metrics: FontMetrics,
    family: str,
    weight: int,
    italic: bool,
    bold_offset: float,
    version: str,
    designer: str,
    license_text: str,
) -> TTFont:
    order = _glyph_order(glyphs)
    amount = _embolden_amount(weight, bold_offset)
    glyf: dict[str, object] = {}
    hmtx: dict[str, tuple[int, int]] = {}

    notdef = QuadOutline([]).to_tt_glyph()
    glyf[".notdef"] = notdef
    hmtx[".notdef"] = (int(metrics.units_per_em * 0.5), 0)
    glyf["space"] = QuadOutline([]).to_tt_glyph()
    hmtx["space"] = (int(metrics.units_per_em * 0.3), 0)

    for glyph in glyphs:
        quad = glyph.skeleton.embolden(amount)
        if italic:
            # post.italicAngle is negative for a right lean, the shear is positive
            quad = quad.shear(-ITALIC_ANGLE)
        if amount:
            # keep the left side bearing constant across weights
            quad = quad.translate(amount, 0)
        glyf[glyph.name] = quad.to_tt_glyph()
        advance = glyph.advance + 2 * amount
        hmtx[glyph.name] = (otRound(max(advance, glyph.advance * 0.5)), otRound(0))

    cmap: dict[int, str] = {32: "space"}
    for glyph in glyphs:
        for cp in glyph.unicodes:
            cmap.setdefault(cp, glyph.name)

    legacy_family, legacy_style, typo_family, typo_style = _legacy_names(family, weight, italic)
    ps = _ps_name(family, weight, italic)
    fb = FontBuilder(metrics.units_per_em, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyf)
    fb.setupHorizontalMetrics(hmtx)
    fb.setupHorizontalHeader(
        ascent=otRound(metrics.ascender),
        descent=otRound(metrics.descender),
        lineGap=0,
        caretSlopeRise=1 if italic else 0,
        caretSlopeRun=otRound(math.tan(math.radians(ITALIC_ANGLE))) if italic else 0,
    )
    fb.setupNameTable({
        "familyName": legacy_family,
        "styleName": legacy_style,
        "uniqueFontIdentifier": f"{family};{version};{ps}",
        "fullName": f"{legacy_family} {legacy_style}".strip(),
        "psName": ps,
        "version": f"Version {version}",
        "designer": designer or "fontbridge",
        "description": "built with fontbridge",
        "licenseDescription": license_text,
        "typographicFamily": typo_family,
        "typographicSubfamily": typo_style,
    })
    fb.setupOS2(
        version=4,
        sTypoAscender=otRound(metrics.ascender),
        sTypoDescender=otRound(metrics.descender),
        sTypoLineGap=0,
        usWinAscent=otRound(metrics.ascender),
        usWinDescent=otRound(abs(metrics.descender)),
        sxHeight=otRound(metrics.x_height),
        sCapHeight=otRound(metrics.cap_height),
        usWeightClass=weight,
        fsSelection=_fs_selection(weight, italic),
        fsType=0,
        achVendID="FRNB",
    )
    fb.setupPost(italicAngle=ITALIC_ANGLE if italic else 0.0, isFixedPitch=0)
    fb.setupMaxp()
    fb.setupHead(unitsPerEm=metrics.units_per_em, created=FIXED_DATE, modified=FIXED_DATE,
                 macStyle=(1 if weight >= 700 else 0) | (2 if italic else 0))
    return fb.font


def _fs_selection(weight: int, italic: bool) -> int:
    bits = 1 << 7  # USE_TYPO_METRICS
    if italic:
        bits |= 1 << 0
    if weight >= 700:
        bits |= 1 << 5
    if weight == 400 and not italic:
        bits |= 1 << 6
    return bits


# --------------------------------------------------------------------------
# variable font
# --------------------------------------------------------------------------


def _designspace(family: str, weights: list[int], italic: bool, upright: Path, bold: Path, instances: Iterable[tuple[int, str, str]]) -> DesignSpaceDocument:
    lo, hi = 400, max(700, max(weights))
    doc = DesignSpaceDocument()
    axis = AxisDescriptor()
    axis.name = "Weight"
    axis.tag = "wght"
    axis.minimum = lo
    axis.default = lo
    axis.maximum = hi
    axis.map = [(lo, 0.0), (hi, 1.0)]
    doc.addAxis(axis)

    for path, location, name in ((upright, 0.0, "Regular"), (bold, 1.0, "Bold")):
        source = SourceDescriptor()
        source.path = str(path)
        source.location = {"Weight": location}
        source.name = name
        source.familyName = family
        source.styleName = name
        doc.addSource(source)

    for weight, style, ps in instances:
        inst = InstanceDescriptor()
        inst.familyName = family
        inst.styleName = style
        inst.postScriptFontName = ps
        inst.location = {"Weight": (weight - lo) / (hi - lo)}
        doc.addInstance(inst)

    doc.elidedFallbackName = "Regular"
    return doc


def _build_variable(
    family: str,
    weights: list[int],
    italic: bool,
    upright: Path,
    bold: Path,
    workdir: Path,
) -> tuple[TTFont, Path]:
    instances = [
        (weight, style_name(weight, italic), _ps_name(family, weight, italic))
        for weight in weights
    ]
    doc = _designspace(family, weights, italic, upright, bold, instances)
    vf, _, _ = varlib_build(doc)
    suffix = "Italic" if italic else ""
    axis_tag = "wght"
    filename = f"{family.replace(' ', '')}-{suffix + '[' if suffix else '['}{axis_tag}].ttf"
    path = workdir / filename
    vf.save(path)
    return vf, path


def _round_glyf(font: TTFont) -> None:
    glyf = font["glyf"]
    for name in font.getGlyphOrder():
        glyph = glyf[name]
        if getattr(glyph, "numberOfContours", 0) > 0 and hasattr(glyph, "coordinates"):
            glyph.coordinates = GlyphCoordinates(
                [(otRound(x), otRound(y)) for x, y in glyph.coordinates]
            )
            glyph.recalcBounds(glyf)


def _rename(font: TTFont, family: str, weight: int, italic: bool, version: str) -> None:
    legacy_family, legacy_style, typo_family, typo_style = _legacy_names(family, weight, italic)
    ps = _ps_name(family, weight, italic)
    name = font["name"]
    values = {
        1: legacy_family,
        2: legacy_style,
        3: f"{family};{version};{ps}",
        4: f"{legacy_family} {legacy_style}".strip(),
        6: ps,
        16: typo_family,
        17: typo_style,
    }
    for name_id, value in values.items():
        name.setName(value, name_id, 3, 1, 0x409)
        name.setName(value, name_id, 1, 0, 0)

    os2 = font["OS/2"]
    os2.usWeightClass = weight
    os2.fsSelection = _fs_selection(weight, italic)
    font["head"].macStyle = (1 if weight >= 700 else 0) | (2 if italic else 0)
    font["post"].italicAngle = ITALIC_ANGLE if italic else 0.0
    hhea = font["hhea"]
    hhea.caretSlopeRise = 1 if italic else 0
    hhea.caretSlopeRun = otRound(math.tan(math.radians(ITALIC_ANGLE))) if italic else 0


# --------------------------------------------------------------------------
# CFF (otf) conversion
# --------------------------------------------------------------------------


def _cff_from_ttf(ttf: TTFont, family: str, weight: int, italic: bool, metrics: FontMetrics, version: str) -> TTFont:
    order = ttf.getGlyphOrder()
    glyph_set = ttf.getGlyphSet()
    charstrings: dict[str, object] = {}

    from fontTools.cffLib import PrivateDict

    priv = PrivateDict()

    for name in order:
        pen = T2CharStringPen(ttf["hmtx"][name][0], glyph_set)
        rec = RecordingPen()
        glyph_set[name].draw(rec)
        outline = _outline_from_recording(rec.value)
        # glyf runs outer contours clockwise; CFF wants counter-clockwise
        outline.reversed().draw(pen)
        charstrings[name] = pen.getCharString(priv)

    legacy_family, legacy_style, typo_family, typo_style = _legacy_names(family, weight, italic)
    ps = _ps_name(family, weight, italic)
    fb = FontBuilder(metrics.units_per_em, isTTF=False)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(ttf.getBestCmap())
    fb.setupCFF(
        ps,
        {
            "version": version,
            "FullName": f"{legacy_family} {legacy_style}".strip(),
            "FamilyName": legacy_family,
            "Weight": legacy_style,
            "ItalicAngle": ITALIC_ANGLE if italic else 0,
            "UnderlinePosition": -100,
            "UnderlineThickness": 50,
        },
        charstrings,
        {},
    )
    fb.setupHorizontalMetrics({name: ttf["hmtx"][name] for name in order})
    fb.setupHorizontalHeader(
        ascent=ttf["hhea"].ascent,
        descent=ttf["hhea"].descent,
        lineGap=0,
        caretSlopeRise=ttf["hhea"].caretSlopeRise,
        caretSlopeRun=ttf["hhea"].caretSlopeRun,
    )
    fb.setupNameTable({
        "familyName": legacy_family,
        "styleName": legacy_style,
        "uniqueFontIdentifier": f"{family};{version};{ps}",
        "fullName": f"{legacy_family} {legacy_style}".strip(),
        "psName": ps,
        "version": f"Version {version}",
        "typographicFamily": typo_family,
        "typographicSubfamily": typo_style,
    })
    fb.setupOS2(
        version=4,
        sTypoAscender=otRound(metrics.ascender),
        sTypoDescender=otRound(metrics.descender),
        sTypoLineGap=0,
        usWinAscent=otRound(metrics.ascender),
        usWinDescent=otRound(abs(metrics.descender)),
        sxHeight=otRound(metrics.x_height),
        sCapHeight=otRound(metrics.cap_height),
        usWeightClass=weight,
        fsSelection=_fs_selection(weight, italic),
        fsType=0,
        achVendID="FRNB",
    )
    fb.setupPost(italicAngle=ITALIC_ANGLE if italic else 0.0)
    fb.setupMaxp()
    fb.setupHead(unitsPerEm=metrics.units_per_em, created=FIXED_DATE, modified=FIXED_DATE,
                 macStyle=(1 if weight >= 700 else 0) | (2 if italic else 0))
    return fb.font


def _outline_from_recording(recording) -> Outline:
    from .geometry import Contour, Cubic, Line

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
            pts = [p for p in args if p is not None]
            for i in range(len(pts) - 1):
                c = pts[i]
                p1 = pts[i + 1]
                current.append(Cubic(
                    prev,
                    (prev[0] + 2 / 3 * (c[0] - prev[0]), prev[1] + 2 / 3 * (c[1] - prev[1])),
                    (p1[0] + 2 / 3 * (c[0] - p1[0]), p1[1] + 2 / 3 * (c[1] - p1[1])),
                    p1,
                ))
                prev = p1
        elif op in ("closePath", "endPath"):
            if current:
                contours.append(Contour(current))
            current = []
            start = None
    if current:
        contours.append(Contour(current))
    return Outline(contours)


# --------------------------------------------------------------------------
# entry point
# --------------------------------------------------------------------------


def build_family(
    glyphs: list[NormalizedGlyph],
    metrics: FontMetrics,
    plan: StylePlan,
    options: BuildOptions,
    workdir: Path,
) -> BuildOutcome:
    workdir.mkdir(parents=True, exist_ok=True)
    masters_dir = workdir / "masters"
    masters_dir.mkdir(exist_ok=True)

    prepared = _prepare_glyphs(glyphs, metrics.units_per_em)
    weights = sorted({400, 700, *plan.weights})
    produced: list[BuiltFile] = []
    variable_info: list[dict] = []

    for italic in ([False, True] if plan.italic else [False]):
        regular = _master(prepared, metrics, options.family, 400, italic, plan.bold_offset,
                          options.version, options.designer, options.license)
        bold = _master(prepared, metrics, options.family, 700, italic, plan.bold_offset,
                       options.version, options.designer, options.license)
        regular_path = masters_dir / f"{'italic' if italic else 'upright'}-400.ttf"
        bold_path = masters_dir / f"{'italic' if italic else 'upright'}-700.ttf"
        regular.save(regular_path)
        bold.save(bold_path)

        vf, vf_path = _build_variable(options.family, weights, italic, regular_path, bold_path, workdir)
        if options.variable:
            style = "Italic" if italic else "Regular"
            produced.append(BuiltFile(vf_path, vf_path.name, style, 400, italic, "ttf"))
            produced.extend(_write_flavors(
                vf, vf_path, [fmt for fmt in ("woff", "woff2") if fmt in options.formats], style, 400, italic,
            ))
            variable_info.append({
                "name": vf_path.name,
                "axes": [{"tag": axis.axisTag, "min": axis.minValue, "default": axis.defaultValue, "max": axis.maxValue}
                         for axis in vf["fvar"].axes],
            })

        for weight in plan.weights:
            instance = instantiateVariableFont(vf, {"wght": weight}, inplace=False, optimize=True)
            _round_glyf(instance)
            _rename(instance, options.family, weight, italic, options.version)
            style = style_name(weight, italic)
            base = f"{options.family.replace(' ', '')}-{style.replace(' ', '')}"
            ttf_path = workdir / f"{base}.ttf"
            instance.save(ttf_path)
            if "ttf" in options.formats:
                produced.append(BuiltFile(ttf_path, ttf_path.name, style, weight, italic, "ttf"))

            if "otf" in options.formats:
                otf = _cff_from_ttf(instance, options.family, weight, italic, metrics, options.version)
                otf_path = workdir / f"{base}.otf"
                otf.save(otf_path)
                produced.append(BuiltFile(otf_path, otf_path.name, style, weight, italic, "otf"))

            wanted = [fmt for fmt in ("woff", "woff2") if fmt in options.formats]
            produced.extend(_write_flavors(instance, ttf_path, wanted, style, weight, italic))

    return BuildOutcome(files=produced, variable=variable_info, glyph_count=len(prepared))


def _write_flavors(
    font: TTFont,
    base_path: Path,
    formats: list[str],
    style: str = "",
    weight: int = 400,
    italic: bool = False,
) -> list[BuiltFile]:
    out: list[BuiltFile] = []
    for fmt in formats:
        flavored = TTFont(base_path)
        flavored.flavor = fmt
        target = base_path.with_suffix(f".{fmt}")
        flavored.save(target)
        out.append(BuiltFile(target, target.name, style, weight, italic, fmt))
    return out


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def cleanup_masters(workdir: Path) -> None:
    masters = workdir / "masters"
    if masters.is_dir():
        for entry in masters.iterdir():
            os.remove(entry)
        masters.rmdir()
