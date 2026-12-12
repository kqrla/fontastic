"""Shared fixtures: a tiny hand-made glyph set that exercises holes and curves."""

from __future__ import annotations

import pytest

# font units, y-up, baseline 0, cap height 700
SAMPLE_PATHS = {
    "H": (
        "M60,0 L160,0 L160,300 L440,300 L440,0 L540,0 L540,700 L440,700 "
        "L440,420 L160,420 L160,700 L60,700 Z"
    ),
    "O": (
        "M50,0 C10,120 10,580 50,700 L350,700 C390,580 390,120 350,0 Z "
        "M130,90 C105,190 105,510 130,610 L270,610 C295,510 295,190 270,90 Z"
    ),
    "I": "M60,0 L240,0 L240,700 L60,700 Z",
    "0": (
        "M40,0 C10,140 10,560 40,700 L260,700 C290,560 290,140 260,0 Z "
        "M115,95 C100,200 100,500 115,605 L185,605 C200,500 200,200 185,95 Z"
    ),
    "n": "M60,0 L160,0 L160,330 C160,380 200,400 240,400 C280,400 300,380 300,340 L300,0 L400,0 L400,360 C400,450 340,490 250,490 C200,490 175,470 160,440 L160,480 L60,480 Z",
    "space": "",
}


@pytest.fixture
def sample_paths() -> dict[str, str]:
    return dict(SAMPLE_PATHS)


@pytest.fixture
def sample_glyph_inputs() -> list[dict]:
    return [
        {"label": char, "path": path, "space": "font"}
        for char, path in SAMPLE_PATHS.items()
        if char != "space"
    ]
