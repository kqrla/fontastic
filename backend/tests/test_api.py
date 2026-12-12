from __future__ import annotations

import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from fontbridge import main as main_module
from fontbridge.store import BuildStore

PATHS = {
    "A": "M0,0 L300,700 L600,0 L500,0 L450,150 L150,150 L100,0 Z",
    "B": "M60,0 L160,0 L160,300 L440,300 L440,0 L540,0 L540,700 L440,700 L440,420 L160,420 L160,700 L60,700 Z",
}


@pytest.fixture
def client(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(main_module, "store", BuildStore(tmp_path / "builds"))
    return TestClient(main_module.app)


def _payload() -> dict:
    return {
        "family": "Api Sample",
        "sources": [{"kind": "glyphs", "glyphs": [
            {"label": char, "path": path, "space": "font"} for char, path in PATHS.items()
        ]}],
        "styles": {"weights": [400, 700], "italic": False},
        "formats": ["ttf", "woff2"],
    }


def test_health_and_capabilities(client: TestClient):
    health = client.get("/health").json()
    assert health["status"] == "ok"
    capabilities = client.get("/api/v1/capabilities").json()
    assert "scan" in capabilities["sources"]
    assert "web" in capabilities["sources"]
    assert "woff2" in capabilities["formats"]
    assert capabilities["sections"] == ["caps", "lower", "number", "symbol"]
    assert capabilities["glyph_sets"] == ["alphabetic", "dingbat"]
    assert capabilities["scripts"] == ["latin"]


def test_dingbat_build_maps_to_private_use_area(client: TestClient):
    payload = _payload()
    payload["family"] = "Marks"
    payload["glyph_set"] = "dingbat"
    payload["sources"] = [{"kind": "glyphs", "glyphs": [
        {"label": "D01", "path": PATHS["A"], "space": "font"},
        {"label": "D02", "path": PATHS["B"], "space": "font"},
    ]}]
    response = client.post("/api/v1/build", json=payload)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["glyph_set"] == "dingbat"
    assert [item["unicode"] for item in result["glyphs"]] == [0xE000, 0xE001]
    assert "missing_basic" not in result["coverage"]
    assert result["coverage"]["dingbats"] == ["\ue000", "\ue001"]
    assert client.get(result["specimen_url"]).status_code == 200


def test_scan_returns_main_table_sections_with_dingbat_pua(client: TestClient):
    image = Image.new("L", (600, 320), 255)
    draw = ImageDraw.Draw(image)
    draw.rectangle([60, 60, 120, 150], fill=0)
    draw.rectangle([300, 60, 360, 150], fill=0)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    response = client.post(
        "/api/v1/scan",
        files={"files": ("sheet.png", buffer.getvalue(), "image/png")},
        data={"options": '{"mode": "dingbat", "pen": "crayon"}'},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["sections"][0]["type"] == "dingbat"
    assert [char["unicode"] for char in body["sections"][0]["chars"]] == [0xE000, 0xE001]


def test_unknown_script_is_rejected(client: TestClient):
    payload = _payload()
    payload["script"] = "cyrillic"
    assert client.post("/api/v1/build", json=payload).status_code == 422


def test_build_and_download(client: TestClient):
    response = client.post("/api/v1/build", json=_payload())
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["build_id"].startswith("b")
    assert result["files"]

    manifest = client.get(result["manifest_url"]).json()
    assert manifest["family"] == "Api Sample"

    ttf = next(item for item in result["files"] if item["format"] == "ttf")
    download = client.get(ttf["url"])
    assert download.status_code == 200
    assert download.content[:4] == b"\x00\x01\x00\x00"

    specimen = client.get(result["specimen_url"])
    assert specimen.status_code == 200
    assert "<svg" in specimen.text


def test_unknown_build_is_404(client: TestClient):
    assert client.get("/api/v1/builds/nope").status_code == 404
    assert client.get("/api/v1/builds/nope/files/x.ttf").status_code == 404


def test_path_traversal_is_blocked(client: TestClient):
    response = client.post("/api/v1/build", json=_payload())
    build_id = response.json()["build_id"]
    assert client.get(f"/api/v1/builds/{build_id}/files/..%2Fmanifest.json").status_code == 404


def test_empty_build_is_422(client: TestClient):
    payload = _payload()
    payload["sources"] = [{"kind": "glyphs", "glyphs": []}]
    assert client.post("/api/v1/build", json=payload).status_code == 422


def test_vision_without_configuration_is_501(client: TestClient, monkeypatch):
    monkeypatch.setattr(main_module.settings.__class__, "vision_enabled", property(lambda self: False))
    response = client.post("/api/v1/complete/vision", json={
        "glyphs": [{"label": "A", "path": PATHS["A"]}],
        "charset": "BCD",
    })
    assert response.status_code == 501
