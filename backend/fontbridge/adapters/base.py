"""Shared adapter primitives."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from ..geometry import Outline

CAPS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
LOWER = "abcdefghijklmnopqrstuvwxyz"
NUMBERS = "0123456789"
SYMBOLS = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"

# The glyph table every source is classified against.  This is the studio's
# inventory table (main branch): caps, lower, number, symbol, in that order.
SECTION_TABLE = ("caps", "lower", "number", "symbol")

CHARSET_BY_SECTION: dict[str, str] = {
    "caps": CAPS,
    "lower": LOWER,
    "number": NUMBERS,
    "symbol": SYMBOLS,
}

# The standalone web apps and the fork plugin name the same rows differently.
SECTION_ALIASES: dict[str, str] = {
    "uppercase": "caps",
    "capitals": "caps",
    "lowercase": "lower",
    "digits": "number",
    "numbers": "number",
    "punctuation": "symbol",
    "symbols": "symbol",
}

# Dingbat sets have no alphabetic labels, so they land in the private use area.
DINGBAT_BASE = 0xE000


def canonical_section(value: str | None) -> str | None:
    """Map any source's row name onto the main-branch table name."""
    if not value:
        return None
    key = str(value).strip().lower()
    return SECTION_ALIASES.get(key, key)


@dataclass
class RawGlyph:
    """A glyph in whatever space its source produced it."""

    label: str
    outline: Outline
    space: Literal["font", "image"] = "font"
    unicodes: list[int] | None = None
    advance: float | None = None
    row: int | None = None
    section: str = ""
    source: str = ""


def unicodes_for_label(label: str, section: str | None = None, index: int | None = None) -> list[int]:
    """Resolve a source label to unicode codepoints.

    Single-character labels map directly. Placeholder labels such as `C07`,
    `c03`, `#04` or `S02` fall back to the canonical order for their section.
    """
    if len(label) == 1:
        return [ord(label)]
    if label.startswith("uni") and len(label) == 7:
        try:
            return [int(label[3:], 16)]
        except ValueError:
            pass
    if label.startswith("u") and 5 <= len(label) <= 6:
        try:
            return [int(label[1:], 16)]
        except ValueError:
            pass
    section = canonical_section(section)
    if section in CHARSET_BY_SECTION and index is not None:
        charset = CHARSET_BY_SECTION[section]
        if index < len(charset):
            return [ord(charset[index])]
    return []


def char_for_filename(name: str) -> str | None:
    """`A.svg`, `a.svg`, `u0041.svg`, `uni0041.svg`, `0.svg` -> character."""
    stem = name.rsplit("/", 1)[-1].rsplit(".", 1)[0].strip()
    if len(stem) == 1:
        return stem
    lowered = stem.lower()
    if lowered.startswith("uni") and len(lowered) == 7:
        try:
            return chr(int(lowered[3:], 16))
        except ValueError:
            return None
    if lowered.startswith("u") and 5 <= len(lowered) <= 6:
        try:
            return chr(int(lowered[1:], 16))
        except ValueError:
            return None
    if lowered.startswith(("glyph", "img")):
        return None
    return stem if len(stem) == 1 else None
