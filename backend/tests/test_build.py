from __future__ import annotations

from pathlib import Path

import pytest
from fontTools.ttLib import TTFont

from fontbridge.builder import BuildOptions, StylePlan, build_family, cleanup_masters
from fontbridge.metrics import normalize_glyphs
from fontbridge.models import (
    BuildRequest,
    GlyphInput,
    MetricsOptions,
    SourceSpec,
    StyleOptions,
)
from fontbridge.pipeline import EmptySourceError, run_build
from fontbridge.store import BuildStore

PATHS = {
    "H": "M60,0 L160,0 L160,300 L440,300 L440,0 L540,0 L540,700 L440,700 L440,420 L160,420 L160,700 L60,700 Z",
    "O": "M50,0 C10,120 10,580 50,700 L350,700 C390,580 390,120 350,0 Z M130,90 C105,190 105,510 130,610 L270,610 C295,510 295,190 270,90 Z",
    "n": "M60,0 L160,0 L160,330 C160,380 200,400 240,400 C280,400 300,380 300,340 L300,0 L400,0 L400,360 C400,450 340,490 250,490 C200,490 175,470 160,440 L160,480 L60,480 Z",
    "0": "M40,0 C10,140 10,560 40,700 L260,700 C290,560 290,140 260,0 Z M115,95 C100,200 100,500 115,605 L185,605 C200,500 200,200 185,95 Z",
}


def _request(**overrides) -> BuildRequest:
    payload = {
        "family": "Sample",
        "sources": [SourceSpec(kind="glyphs", glyphs=[
            GlyphInput(label=char, path=path, space="font") for char, path in PATHS.items()
        ])],
        "styles": StyleOptions(weights=[400, 700], italic=True, bold_offset=28, side_bearing=45),
        "formats": ["ttf", "otf", "woff2"],
        "metrics": MetricsOptions(units_per_em=1000, cap_height=700),
    }
    payload.update(overrides)
    return BuildRequest(**payload)


def test_build_produces_styles_and_variable_font(tmp_path: Path):
    result = run_build(_request(), BuildStore(tmp_path / "builds"))
    names = {item.name for item in result.files}
    assert "Sample-Regular.ttf" in names
    assert "Sample-Bold.ttf" in names
    assert "Sample-Italic.ttf" in names
    assert "Sample-BoldItalic.ttf" in names
    assert any("[wght]" in name for name in names)
    assert any(name.endswith(".otf") for name in names)
    assert any(name.endswith(".woff2") for name in names)
    assert result.variable_fonts
    assert result.variable_fonts[0].axes[0].tag == "wght"


def test_dingbat_build_maps_shapes_to_private_use_area(tmp_path: Path):
    request = BuildRequest(
        family="Marks",
        glyph_set="dingbat",
        sources=[SourceSpec(kind="glyphs", glyphs=[
            GlyphInput(label="D01", path=PATHS["H"], space="font"),
            GlyphInput(label="D02", path=PATHS["O"], space="font"),
        ])],
        styles=StyleOptions(weights=[400], italic=False),
        formats=["ttf"],
        variable=False,
    )
    result = run_build(request, BuildStore(tmp_path / "builds"))
    assert result.glyph_set == "dingbat"
    assert [glyph.unicode for glyph in result.glyphs] == [0xE000, 0xE001]
    assert "missing_basic" not in result.coverage
    assert result.coverage["dingbats"] == ["\ue000", "\ue001"]

    ttf = next(item for item in result.files if item.format == "ttf")
    font = TTFont(str(tmp_path / "builds" / result.build_id / ttf.name))
    cmap = font.getBestCmap()
    assert cmap[0xE000] == "uniE000"
    assert result.specimen_url


def test_dingbat_build_from_standalone_web_payload(tmp_path: Path):
    request = BuildRequest(
        family="Web marks",
        sources=[SourceSpec(kind="web", document={
            "mode": "dingbat",
            "sections": [{"type": "dingbat", "chars": [
                {"label": "glyph_0", "vectorPath": PATHS["H"], "bounds": {"x": 0, "y": 0}},
                {"label": "glyph_1", "vectorPath": PATHS["O"], "bounds": {"x": 120, "y": 0}},
            ]}],
        })],
        styles=StyleOptions(weights=[400], italic=False),
        formats=["ttf"],
        variable=False,
    )
    result = run_build(request, BuildStore(tmp_path / "builds"))
    assert [glyph.unicode for glyph in result.glyphs] == [0xE000, 0xE001]


def test_variable_font_has_weight_axis_and_gvar(tmp_path: Path):
    result = run_build(_request(styles=StyleOptions(weights=[400, 600, 700], italic=False)), BuildStore(tmp_path / "builds"))
    variable = next(f for f in result.files if "[wght]" in f.name)
    path = tmp_path / "builds" / result.build_id / variable.name
    font = TTFont(str(path))
    assert "gvar" in font
    assert "fvar" in font
    axis = font["fvar"].axes[0]
    assert (axis.axisTag, axis.minValue, axis.maxValue) == ("wght", 400, 700)
    assert "STAT" in font


def test_static_styles_are_named_and_weighted(tmp_path: Path):
    result = run_build(_request(), BuildStore(tmp_path / "builds"))
    bold = next(f for f in result.files if f.name == "Sample-Bold.ttf")
    font = TTFont(str(tmp_path / "builds" / result.build_id / bold.name))
    assert font["OS/2"].usWeightClass == 700
    assert font["OS/2"].fsSelection & (1 << 5)  # bold bit
    assert font["name"].getDebugName(2) == "Bold"
    assert font["name"].getDebugName(1) == "Sample"
    assert font["head"].macStyle & 1

    bold_italic = next(f for f in result.files if f.name == "Sample-BoldItalic.ttf")
    bold_italic_font = TTFont(str(tmp_path / "builds" / result.build_id / bold_italic.name))
    assert bold_italic_font["name"].getDebugName(1) == "Sample"
    assert bold_italic_font["name"].getDebugName(2) == "Bold Italic"
    assert bold_italic_font["name"].getDebugName(6) == "Sample-BoldItalic"

    italic = next(f for f in result.files if f.name == "Sample-Italic.ttf")
    italic_font = TTFont(str(tmp_path / "builds" / result.build_id / italic.name))
    assert italic_font["post"].italicAngle == -12
    assert italic_font["OS/2"].fsSelection & 1


def test_cmap_and_metrics(tmp_path: Path):
    result = run_build(_request(), BuildStore(tmp_path / "builds"))
    assert result.metrics.cap_height == 700
    regular = next(f for f in result.files if f.name == "Sample-Regular.ttf")
    font = TTFont(str(tmp_path / "builds" / result.build_id / regular.name))
    cmap = font.getBestCmap()
    for char in "HOn0":
        assert ord(char) in cmap
    assert 32 in cmap  # space is always present
    assert font["head"].unitsPerEm == 1000


def test_bold_outlines_are_heavier(tmp_path: Path):
    result = run_build(_request(), BuildStore(tmp_path / "builds"))
    root = tmp_path / "builds" / result.build_id
    regular = TTFont(str(root / "Sample-Regular.ttf"))
    bold = TTFont(str(root / "Sample-Bold.ttf"))
    regular_h = regular["glyf"]["H"]
    bold_h = bold["glyf"]["H"]
    assert (bold_h.xMax - bold_h.xMin) > (regular_h.xMax - regular_h.xMin)
    assert bold_h.xMin == pytest.approx(regular_h.xMin, abs=2)


def test_otf_has_cff_table(tmp_path: Path):
    from PIL import ImageFont

    result = run_build(_request(), BuildStore(tmp_path / "builds"))
    otf = next(f for f in result.files if f.name == "Sample-Regular.otf")
    path = tmp_path / "builds" / result.build_id / otf.name
    font = TTFont(str(path))
    assert "CFF " in font
    assert "glyf" not in font
    assert font.getBestCmap()[ord("H")] == "H"
    # freetype must be able to rasterise it
    assert ImageFont.truetype(str(path), 48).getmask("HO").getbbox() is not None


def test_woff2_round_trips(tmp_path: Path):
    result = run_build(_request(), BuildStore(tmp_path / "builds"))
    woff2 = next(f for f in result.files if f.name == "Sample-Regular.woff2")
    path = tmp_path / "builds" / result.build_id / woff2.name
    assert path.read_bytes()[:4] == b"wOF2"
    font = TTFont(str(path))
    assert ord("H") in font.getBestCmap()
    assert font["head"].unitsPerEm == 1000


def test_shapes_and_renders():
    hb = pytest.importorskip("uharfbuzz")
    from PIL import ImageFont

    with __import__("tempfile").TemporaryDirectory() as tmp:
        request = _request(formats=["ttf"], styles=StyleOptions(weights=[400], italic=False))
        result = run_build(request, BuildStore(Path(tmp) / "builds"))
        regular = next(f for f in result.files if f.name == "Sample-Regular.ttf")
        path = Path(tmp) / "builds" / result.build_id / regular.name

        blob = hb.Blob.from_file_path(str(path))
        face = hb.Face(blob)
        font = hb.Font(face)
        buffer = hb.Buffer()
        buffer.add_str("HOn0")
        buffer.guess_segment_properties()
        hb.shape(font, buffer)
        assert len(buffer.glyph_infos) == 4
        assert all(info.codepoint != 0 for info in buffer.glyph_infos)

        mask = ImageFont.truetype(str(path), 64).getmask("HOn0")
        assert mask.getbbox() is not None


def test_derive_adds_lookalikes_and_accents(tmp_path: Path):
    subset = {char: path for char, path in PATHS.items() if char in ("H", "O", "n")}
    request = _request(
        sources=[SourceSpec(kind="glyphs", glyphs=[
            GlyphInput(label=char, path=path, space="font") for char, path in subset.items()
        ])],
        derive=True,
        styles=StyleOptions(weights=[400], italic=False),
        formats=["ttf"],
    )
    result = run_build(request, BuildStore(tmp_path / "builds"))
    labels = {glyph.label for glyph in result.glyphs}
    assert "0" in labels  # derived from O
    assert result.warnings


def test_empty_source_is_rejected(tmp_path: Path):
    request = BuildRequest(family="Empty", sources=[SourceSpec(kind="glyphs", glyphs=[])])
    with pytest.raises(EmptySourceError):
        run_build(request, BuildStore(tmp_path / "builds"))


def test_master_glyph_structure_is_compatible():
    """Masters must share point counts or gvar cannot interpolate."""
    glyphs = normalize_glyphs(
        [__import__("fontbridge.adapters.base", fromlist=["RawGlyph"]).RawGlyph(
            label=char, outline=__import__("fontbridge.geometry", fromlist=["parse_svg_path"]).parse_svg_path(path),
            unicodes=[ord(char)],
        ) for char, path in PATHS.items()],
        MetricsOptions(), side_bearing=45,
    )
    with __import__("tempfile").TemporaryDirectory() as tmp:
        workdir = Path(tmp)
        plan = StylePlan(weights=[400, 700], italic=False)
        build_family(glyphs.glyphs, glyphs.metrics, plan, BuildOptions(family="Compat", formats=["ttf"]), workdir)
        regular = TTFont(str(workdir / "masters" / "upright-400.ttf"))
        bold = TTFont(str(workdir / "masters" / "upright-700.ttf"))
        for name in regular.getGlyphOrder():
            coords_r, ends_r, _ = regular["glyf"][name].getCoordinates(regular["glyf"])
            coords_b, ends_b, _ = bold["glyf"][name].getCoordinates(bold["glyf"])
            assert len(coords_r) == len(coords_b)
            assert ends_r == ends_b
        cleanup_masters(workdir)
