from __future__ import annotations

import base64
import io
import zipfile

from PIL import Image, ImageDraw

from fontbridge.adapters import read_source
from fontbridge.adapters.editor import read_editor_document
from fontbridge.adapters.plugin import read_plugin_payload
from fontbridge.adapters.svg import read_svg_files
from fontbridge.models import SourceSpec

TRIANGLE = "M0,0 L100,0 L50,100 Z"


def test_editor_dict_document():
    glyphs = read_editor_document({
        "name": "studio",
        "glyphs": {
            "A": {"unicode": 65, "path": TRIANGLE, "width": 520},
            "B": {"unicode": 66, "path": TRIANGLE},
            "C": {"unicode": 67, "path": None},
        },
    })
    assert {g.unicodes[0] for g in glyphs} == {65, 66}
    assert glyphs[0].advance == 520
    assert glyphs[0].space == "font"


def test_editor_list_document_from_fabric_editor():
    glyphs = read_editor_document({
        "glyphs": [{"character": "x", "svgPath": TRIANGLE}],
        "settings": {"unitsPerEm": 1000},
    })
    assert len(glyphs) == 1
    assert glyphs[0].unicodes == [ord("x")]


def test_plugin_payload_maps_sections_to_unicode():
    payload = {
        "sections": [
            {"type": "caps", "chars": [
                {"label": "A", "vectorPath": TRIANGLE, "bounds": {"x": 10, "y": 20}},
                {"label": "B", "vectorPath": TRIANGLE, "bounds": {"x": 90, "y": 20}},
            ]},
            {"type": "lower", "chars": [
                {"label": "c01", "vectorPath": TRIANGLE, "bounds": {"x": 10, "y": 90}},
            ]},
        ]
    }
    glyphs = read_plugin_payload(payload)
    assert [g.unicodes[0] for g in glyphs] == [ord("A"), ord("B"), ord("a")]
    # contours are re-anchored at their absolute image position
    assert glyphs[0].outline.bbox()[0] == 10
    assert glyphs[0].space == "image"
    assert [g.row for g in glyphs] == [0, 0, 1]  # rows recovered from bounds


def test_plugin_payload_maps_standalone_web_rows_onto_main_table():
    payload = {
        "sections": [
            {"type": "uppercase", "chars": [
                {"label": "A", "vectorPath": TRIANGLE, "bounds": {"x": 0, "y": 0}},
                {"label": "B", "vectorPath": TRIANGLE, "bounds": {"x": 80, "y": 0}},
            ]},
            {"type": "digits", "chars": [{"label": "0", "vectorPath": TRIANGLE, "bounds": {"x": 0, "y": 80}}]},
            {"type": "punctuation", "chars": [{"label": "!", "vectorPath": TRIANGLE, "bounds": {"x": 80, "y": 80}}]},
            {"type": "lowercase", "chars": [{"label": "c01", "vectorPath": TRIANGLE, "bounds": {"x": 160, "y": 80}}]},
        ]
    }
    glyphs = read_plugin_payload(payload)
    assert [g.unicodes[0] for g in glyphs] == [ord("A"), ord("B"), ord("0"), ord("!"), ord("a")]


def test_dingbat_payload_maps_shapes_to_private_use_area():
    payload = {
        "mode": "dingbat",
        "textureMode": "crayon",
        "sections": [{"type": "dingbat", "chars": [
            {"label": "glyph_0", "vectorPath": TRIANGLE, "bounds": {"x": 0, "y": 0}},
            {"label": "glyph_1", "vectorPath": TRIANGLE, "bounds": {"x": 80, "y": 0}},
        ]}],
    }
    glyphs = read_plugin_payload(payload)
    assert [g.unicodes for g in glyphs] == [[0xE000], [0xE001]]


def test_bead_payload_keeps_a_to_z_labels():
    payload = {
        "mode": "bead",
        "sections": [{"type": "bead", "chars": [
            {"label": "glyph_0", "vectorPath": TRIANGLE, "bounds": {"x": 0, "y": 0}},
            {"label": "glyph_1", "vectorPath": TRIANGLE, "bounds": {"x": 80, "y": 0}},
        ]}],
    }
    glyphs = read_plugin_payload(payload)
    assert [g.unicodes for g in glyphs] == [[ord("A")], [ord("B")]]


def test_svg_files_by_filename():
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="{TRIANGLE}"/></svg>'
    glyphs = read_svg_files({"A.svg": svg, "u0062.svg": svg, "notes.txt": svg})
    assert sorted(g.unicodes[0] for g in glyphs) == [ord("A"), ord("b")]


def test_svg_zip_upload():
    buffer = io.BytesIO()
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="{TRIANGLE}"/></svg>'
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("Z.svg", svg)
        archive.writestr("readme.md", "ignore me")
    payload = base64.b64encode(buffer.getvalue()).decode()
    glyphs = read_svg_files({"letters.zip": payload})
    assert [g.unicodes[0] for g in glyphs] == [ord("Z")]


def test_scan_source_reads_png_bytes():
    image = Image.new("L", (400, 200), 255)
    draw = ImageDraw.Draw(image)
    draw.rectangle([40, 60, 90, 140], fill=0)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    glyphs = read_source(SourceSpec(kind="scan", files={"sheet.png": base64.b64encode(buffer.getvalue()).decode()},
                                   options={"blur_sigma": 0, "dilate_radius": 0}))
    assert len(glyphs) == 1
    assert glyphs[0].space == "image"
