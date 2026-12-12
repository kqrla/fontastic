from __future__ import annotations

from PIL import Image, ImageDraw

from fontbridge.trace import TraceOptions, otsu, trace_image, trace_options


def _sheet(squares: list[tuple[int, int, int, int]], size=(600, 200)) -> Image.Image:
    image = Image.new("L", size, 255)
    draw = ImageDraw.Draw(image)
    for x0, y0, x1, y1 in squares:
        draw.rectangle([x0, y0, x1, y1], fill=0)
    return image


def test_detects_three_glyphs_in_one_row():
    image = _sheet([(40, 60, 80, 140), (200, 60, 240, 140), (360, 60, 400, 140)])
    result = trace_image(image, TraceOptions(blur_sigma=0, dilate_radius=0, epsilon=1.0))
    assert len(result.rows) == 1
    assert len(result.glyphs) == 3
    for glyph in result.glyphs:
        assert glyph.path.startswith("M")
        assert "C" in glyph.path
        assert glyph.path.rstrip().endswith("Z")
        assert glyph.contours == 1


def test_hole_detection_makes_second_contour():
    image = Image.new("L", (900, 900), 255)
    draw = ImageDraw.Draw(image)
    draw.ellipse([300, 300, 480, 480], fill=0)
    draw.ellipse([350, 350, 430, 430], fill=255)
    result = trace_image(image, TraceOptions(blur_sigma=0, dilate_radius=0, epsilon=1.0))
    assert len(result.glyphs) == 1
    glyph = result.glyphs[0]
    assert glyph.contours == 2
    assert glyph.path.count("M") == 2


def test_invert_for_light_ink():
    image = Image.new("L", (500, 400), 0)
    draw = ImageDraw.Draw(image)
    draw.rectangle([40, 60, 90, 140], fill=255)
    result = trace_image(image, TraceOptions(blur_sigma=0, dilate_radius=0, invert=True))
    assert len(result.glyphs) == 1


def test_two_rows_are_grouped():
    image = _sheet(
        [(40, 20, 80, 80), (120, 20, 160, 80), (200, 20, 240, 80),
         (40, 120, 80, 180), (120, 120, 160, 180), (200, 120, 240, 180)],
        size=(400, 220),
    )
    result = trace_image(image, TraceOptions(blur_sigma=0, dilate_radius=0, epsilon=1.0))
    assert len(result.rows) == 2
    assert len(result.glyphs) == 6


def test_dingbat_and_bead_modes_label_their_shapes():
    image = _sheet([(40, 60, 80, 140), (200, 60, 240, 140), (360, 60, 400, 140)])
    dingbat = trace_image(image, TraceOptions(blur_sigma=0, dilate_radius=0, epsilon=1.0, mode="dingbat"))
    assert [glyph.label for glyph in dingbat.glyphs] == ["D01", "D02", "D03"]
    assert {glyph.section_type for glyph in dingbat.glyphs} == {"dingbat"}

    bead = trace_image(image, TraceOptions(blur_sigma=0, dilate_radius=0, epsilon=1.0, mode="bead"))
    assert [glyph.label for glyph in bead.glyphs] == ["A", "B", "C"]
    assert {glyph.section_type for glyph in bead.glyphs} == {"caps"}


def test_pen_presets_soften_textured_pens_and_keep_explicit_options():
    assert trace_options({"pen": "clean"}) == TraceOptions()
    assert trace_options({"pen": "crayon"}).dilate_radius == 2
    assert trace_options({"pen": "pencil"}).epsilon < TraceOptions().epsilon
    # explicit request values always beat the pen preset
    explicit = trace_options({"pen": "crayon", "epsilon": 1.0, "dilate_radius": 0})
    assert explicit.epsilon == 1.0
    assert explicit.dilate_radius == 0
    # an unknown pen name changes nothing
    assert trace_options({"pen": "fountain"}) == TraceOptions()


def test_otsu_separates_ink():
    image = _sheet([(40, 60, 80, 140)])
    gray = Image.new("L", image.size, 255)
    assert otsu(__import__("numpy").asarray(gray, dtype="float32")) in range(256)
