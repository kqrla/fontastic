from __future__ import annotations

import pytest

from fontbridge.geometry import (
    nesting_depths,
    normalize_winding,
    parse_svg_document,
    parse_svg_path,
    to_quadratic,
)


def test_parse_square():
    outline = parse_svg_path("M0,0 L100,0 L100,100 L0,100 Z")
    assert len(outline.contours) == 1
    assert outline.bbox() == (0, 0, 100, 100)
    assert len(outline.contours[0].segments) == 4


def test_parse_relative_and_arcs():
    outline = parse_svg_path("m0,0 h100 v100 h-100 z")
    assert outline.bbox() == (0, 0, 100, 100)
    arc = parse_svg_path("M0,0 A50,50 0 0 1 100,0 L100,50 Z")
    assert not arc.is_empty()
    assert arc.bbox()[2] == pytest.approx(100, abs=1)


def test_winding_normalised():
    # both contours drawn the same direction on purpose
    outline = parse_svg_path(
        "M0,0 L200,0 L200,200 L0,200 Z "
        "M50,50 L150,50 L150,150 L50,150 Z"
    )
    normalised = normalize_winding(outline)
    depths = nesting_depths(normalised)
    areas = [c.signed_area() for c in normalised.contours]
    assert depths == [0, 1]
    assert areas[0] > 0  # outer counter-clockwise
    assert areas[1] < 0  # hole clockwise


def test_quadratic_keeps_shape():
    outline = parse_svg_path("M50,0 C10,120 10,580 50,700 L350,700 L350,0 Z")
    quad = to_quadratic(outline, max_err=0.5)
    expected = outline.true_bbox(0.2)
    actual = quad.to_outline().true_bbox(0.2)
    for want, got in zip(expected, actual, strict=False):
        assert got == pytest.approx(want, abs=1.0)


def test_embolden_preserves_topology():
    outline = parse_svg_path("M50,0 C10,120 10,580 50,700 L350,700 L350,0 Z")
    quad = to_quadratic(outline)
    bold = quad.embolden(30)
    assert [len(c.points) for c in bold.contours] == [len(c.points) for c in quad.contours]
    thin_box, bold_box = quad.bbox(), bold.bbox()
    assert bold_box[0] < thin_box[0]  # grows left
    assert bold_box[2] > thin_box[2]  # grows right
    assert bold_box[3] > thin_box[3]  # grows up


def test_hole_shrinks_when_emboldened():
    outline = normalize_winding(parse_svg_path(
        "M0,0 L200,0 L200,200 L0,200 Z M60,60 L140,60 L140,140 L60,140 Z"
    ))
    quad = to_quadratic(outline)
    bold = quad.embolden(20)
    # the second contour is the hole: its ink should move inwards, so its bbox grows
    assert bold.contours[1].bbox()[0] < quad.contours[1].bbox()[0]


def test_shear():
    outline = parse_svg_path("M0,0 L100,0 L100,100 L0,100 Z")
    sheared = outline.shear(12)  # positive shear leans the top to the right
    assert sheared.bbox()[2] > 100
    assert sheared.bbox()[0] == pytest.approx(0, abs=1e-6)


def test_svg_roundtrip():
    outline = parse_svg_path("M0,0 C50,100 150,100 200,0 L200,200 L0,200 Z")
    again = parse_svg_path(outline.to_svg_path(3))
    for a, b in zip(outline.bbox(), again.bbox(), strict=False):
        assert a == pytest.approx(b, abs=0.1)


def test_svg_document_with_shapes():
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        '<rect x="10" y="10" width="80" height="80"/></svg>'
    )
    outline = parse_svg_document(svg)
    assert not outline.is_empty()
    assert outline.bbox()[2] - outline.bbox()[0] == pytest.approx(80, abs=1)
