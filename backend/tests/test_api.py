from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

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
    assert "woff2" in capabilities["formats"]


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
