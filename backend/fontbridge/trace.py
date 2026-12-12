"""Deterministic raster -> vector glyph pipeline.

A server-side port of the fontasy / fontasy_fork / fontasy-mask scan pipeline:
grayscale -> gaussian blur -> otsu binarisation -> gap bridging -> connected
components -> fragment merge -> row grouping -> case classification ->
Moore boundary tracing -> hole detection -> Douglas-Peucker simplification ->
Catmull-Rom smoothing to cubic beziers.

No model, no randomness: the same pixels always give the same paths.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Literal

import numpy as np
from PIL import Image, ImageOps

RowType = Literal["caps", "lower", "number", "symbol", "dingbat", "skip"]

# Moore neighbourhood, clockwise starting north-west
_MDX = (-1, 0, 1, 1, 1, 0, -1, -1)
_MDY = (-1, -1, -1, 0, 1, 1, 1, 0)


@dataclass
class TraceOptions:
    threshold: int | None = None          # None -> otsu
    invert: bool = False                  # True for white ink on a dark ground
    blur_sigma: float = 1.5
    dilate_radius: int = 1
    epsilon: float = 2.0                  # Douglas-Peucker tolerance, pixels
    min_area_ratio: float = 0.0003        # of the whole image
    max_area_ratio: float = 0.06
    mode: Literal["alphabetic", "dingbat", "bead"] = "alphabetic"
    row_types: list[str] | None = None    # manual override, one per detected row
    max_side: int = 2400                  # downscale guard


# Pens the sources can draw with.  The studio's pen/vector tools already hand
# over vectors, so they add nothing; the standalone web apps' texture pens
# leave a rougher raster and get a looser trace.  Explicit options always win.
PEN_PRESETS: dict[str, dict[str, float | int]] = {
    "pen": {},
    "vector": {},
    "clean": {},
    "pencil": {"blur_sigma": 1.0, "epsilon": 1.4},
    "rough": {"epsilon": 2.6},
    "crayon": {"blur_sigma": 2.0, "dilate_radius": 2, "epsilon": 3.0},
    "chalk": {"blur_sigma": 2.0, "epsilon": 3.2},
}


def pen_options(pen: str | None) -> dict[str, float | int]:
    """Trace defaults for a pen name; unknown pens fall back to the plain defaults."""
    return dict(PEN_PRESETS.get((pen or "").strip().lower(), {}))


def trace_options(raw: dict | None = None) -> TraceOptions:
    """Build options from a request dict, with the pen preset under explicit values."""
    if not raw:
        return TraceOptions()
    merged = {**pen_options(str(raw.get("pen") or "")), **raw}
    allowed = {key: value for key, value in merged.items() if key in TraceOptions.__dataclass_fields__}
    return TraceOptions(**allowed)


@dataclass
class Component:
    x: int
    y: int
    w: int
    h: int
    area: int

    @property
    def cx(self) -> float:
        return self.x + self.w / 2.0

    @property
    def cy(self) -> float:
        return self.y + self.h / 2.0


@dataclass
class TracedGlyph:
    label: str
    section_type: str
    index: int
    bounds: dict
    path: str
    contours: int = 1


@dataclass
class TracedRow:
    type: str
    count: int
    height: int
    glyphs: list[TracedGlyph] = field(default_factory=list)


@dataclass
class TraceResult:
    width: int
    height: int
    threshold: int
    rows: list[TracedRow]
    glyphs: list[TracedGlyph]


# --------------------------------------------------------------------------
# preprocessing
# --------------------------------------------------------------------------


def to_gray(img: Image.Image) -> np.ndarray:
    """ITU-R BT.601 luma, with transparency composited over white."""
    rgba = img.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.float32)
    alpha = arr[..., 3:4] / 255.0
    rgb = arr[..., :3] * alpha + 255.0 * (1.0 - alpha)
    return 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]


def otsu(gray: np.ndarray) -> int:
    values = np.clip(np.rint(gray), 0, 255).astype(np.uint8)
    hist = np.bincount(values.ravel(), minlength=256).astype(np.float64)
    total = hist.sum()
    if total == 0:
        return 128
    levels = np.arange(256, dtype=np.float64)
    weight0 = np.cumsum(hist) / total
    mean0 = np.cumsum(hist * levels) / total
    mean_total = mean0[-1]
    weight1 = 1.0 - weight0
    with np.errstate(divide="ignore", invalid="ignore"):
        between = weight0 * weight1 * ((mean0 / weight0) - ((mean_total - mean0) / weight1)) ** 2
    between = np.nan_to_num(between, nan=0.0, posinf=0.0, neginf=0.0)
    best = int(np.argmax(between))
    # a bimodal image gives the same variance for a whole range of thresholds;
    # take the middle of that plateau instead of its first index
    peak = between[best]
    low = best
    while low > 0 and between[low - 1] >= peak - 1e-9:
        low -= 1
    high = best
    while high < 255 and between[high + 1] >= peak - 1e-9:
        high += 1
    return round((low + high) / 2)


def gaussian_blur(gray: np.ndarray, sigma: float) -> np.ndarray:
    if sigma <= 0:
        return gray
    from scipy.ndimage import gaussian_filter

    return gaussian_filter(gray, sigma=sigma, mode="nearest")


def binarize(gray: np.ndarray, threshold: int, invert: bool) -> np.ndarray:
    mask = gray > threshold if invert else gray < threshold
    return mask.astype(np.uint8)


def dilate(binary: np.ndarray, radius: int) -> np.ndarray:
    if radius <= 0:
        return binary
    from scipy.ndimage import binary_dilation

    r = radius
    ys, xs = np.mgrid[-r:r + 1, -r:r + 1]
    footprint = (xs * xs + ys * ys) <= r * r
    return binary_dilation(binary.astype(bool), structure=footprint).astype(np.uint8)


# --------------------------------------------------------------------------
# segmentation
# --------------------------------------------------------------------------


def label_components(binary: np.ndarray) -> list[Component]:
    from scipy.ndimage import find_objects, label

    labels, count = label(binary.astype(bool), structure=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))
    if count == 0:
        return []
    areas = np.bincount(labels.ravel(), minlength=count + 1)
    out: list[Component] = []
    for idx, slc in enumerate(find_objects(labels), start=1):
        if slc is None:
            continue
        y0, y1 = slc[0].start, slc[0].stop
        x0, x1 = slc[1].start, slc[1].stop
        out.append(Component(x=x0, y=y0, w=x1 - x0, h=y1 - y0, area=int(areas[idx])))
    return out


def merge_fragments(comps: list[Component]) -> list[Component]:
    """Glue small fragments (i-dots, broken strokes) onto their neighbour."""
    if len(comps) < 2:
        return comps
    ordered = sorted(comps, key=lambda c: c.area, reverse=True)
    med_area = ordered[max(0, int(len(ordered) * 0.4) - 1)].area
    frag_threshold = med_area * 0.18
    used = [False] * len(ordered)
    out: list[Component] = []
    for i, comp in enumerate(ordered):
        if used[i]:
            continue
        current = Component(comp.x, comp.y, comp.w, comp.h, comp.area)
        for j in range(i + 1, len(ordered)):
            if used[j] or ordered[j].area > frag_threshold:
                continue
            frag = ordered[j]
            gap_x = max(0, max(frag.x, current.x) - min(frag.x + frag.w, current.x + current.w))
            gap_y = max(0, max(frag.y, current.y) - min(frag.y + frag.h, current.y + current.h))
            if gap_x < current.h * 0.55 and gap_y < current.h * 0.65:
                x0 = min(current.x, frag.x)
                y0 = min(current.y, frag.y)
                x1 = max(current.x + current.w, frag.x + frag.w)
                y1 = max(current.y + current.h, frag.y + frag.h)
                current = Component(x0, y0, x1 - x0, y1 - y0, current.area + frag.area)
                used[j] = True
        used[i] = True
        out.append(current)
    return out


def group_rows(comps: list[Component]) -> list[list[Component]]:
    if not comps:
        return []
    ordered = sorted(comps, key=lambda c: c.cy)
    rows: list[list[Component]] = [[ordered[0]]]
    for comp in ordered[1:]:
        row = rows[-1]
        avg_mid = sum(c.cy for c in row) / len(row)
        avg_h = sum(c.h for c in row) / len(row)
        if abs(comp.cy - avg_mid) > avg_h * 0.55:
            rows.append([comp])
        else:
            row.append(comp)
    return [sorted(r, key=lambda c: c.x) for r in rows]


def _median(values: list[float]) -> float:
    return float(np.median(np.array(values, dtype=np.float64)))


def auto_classify(rows: list[list[Component]]) -> list[str]:
    if not rows:
        return []
    row_med = [_median([c.h for c in row]) for row in rows]
    all_med = _median(row_med)
    if len(rows) == 2 and len(rows[0]) >= 24 and len(rows[1]) >= 24:
        return ["caps", "lower"]
    types: list[str] = []
    for idx, row in enumerate(rows):
        count = len(row)
        ratio = row_med[idx] / all_med if all_med else 1.0
        if count <= 4:
            types.append("symbol")
        elif count == 10:
            types.append("number")
        elif ratio > 1.1:
            types.append("caps")
        elif ratio < 0.9:
            types.append("lower")
        else:
            types.append("caps" if idx % 2 == 0 else "lower")
    return types


# --------------------------------------------------------------------------
# contour tracing
# --------------------------------------------------------------------------


def _moore_dir(fx: int, fy: int, tx: int, ty: int) -> int:
    dx = (tx > fx) - (tx < fx)
    dy = (ty > fy) - (ty < fy)
    for d in range(8):
        if _MDX[d] == dx and _MDY[d] == dy:
            return d
    return -1


def moore_trace(binary: np.ndarray, sx: int, sy: int) -> list[tuple[int, int]]:
    h, w = binary.shape
    if not binary[sy, sx]:
        return []
    points: list[tuple[int, int]] = [(sx, sy)]
    bx, by = sx - 1, sy
    px, py = sx, sy
    limit = min((w + h) * 16, 40000)
    for iteration in range(limit):
        bdir = _moore_dir(px, py, bx, by)
        if bdir < 0:
            break
        qx = qy = -1
        nbx, nby = bx, by
        for i in range(8):
            d = (bdir + i) % 8
            nx, ny = px + _MDX[d], py + _MDY[d]
            if not (0 <= nx < w and 0 <= ny < h):
                continue
            if not binary[ny, nx]:
                nbx, nby = nx, ny
                continue
            qx, qy = nx, ny
            break
        if qx < 0:
            break
        if (qx, qy) == (sx, sy) and iteration > 2:
            break
        points.append((qx, qy))
        bx, by = nbx, nby
        px, py = qx, qy
    return points


def flood_fill_bg(local: np.ndarray) -> np.ndarray:
    """Background pixels reachable from the padded border."""
    h, w = local.shape
    reached = np.zeros((h, w), dtype=bool)
    stack = [(0, 0)]
    reached[0, 0] = True
    while stack:
        x, y = stack.pop()
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not reached[ny, nx] and not local[ny, nx]:
                reached[ny, nx] = True
                stack.append((nx, ny))
    return reached


def find_holes(local: np.ndarray, reached: np.ndarray) -> list[list[tuple[int, int]]]:
    """Counters (the inside of o, p, d) as inner contours."""
    h, w = local.shape
    visited = np.zeros((h, w), dtype=bool)
    holes: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if local[y, x] or reached[y, x] or visited[y, x]:
                continue
            stack = [(x, y)]
            visited[y, x] = True
            pixels = [(x, y)]
            while stack:
                hx, hy = stack.pop()
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = hx + dx, hy + dy
                    if 0 <= nx < w and 0 <= ny < h and not local[ny, nx] and not reached[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        stack.append((nx, ny))
                        pixels.append((nx, ny))
            inverse = np.zeros((h, w), dtype=np.uint8)
            for px, py in pixels:
                inverse[py, px] = 1
            contour = moore_trace(inverse, x, y)
            if len(contour) > 2:
                holes.append(contour)
    return holes


def simplify(points: list[tuple[int, int]], epsilon: float) -> list[tuple[int, int]]:
    """Douglas-Peucker on a closed polygon."""
    if len(points) <= 2:
        return points
    closed = [*points, points[0]]
    return _rdp(closed, epsilon)[:-1]


def _rdp(points: list[tuple[int, int]], epsilon: float) -> list[tuple[int, int]]:
    if len(points) <= 2:
        return points
    start, end = points[0], points[-1]
    dx, dy = end[0] - start[0], end[1] - start[1]
    length2 = dx * dx + dy * dy
    best_dist, best_idx = 0.0, 0
    for i in range(1, len(points) - 1):
        px, py = points[i]
        if length2 == 0:
            dist = math.hypot(px - start[0], py - start[1])
        else:
            t = max(0.0, min(1.0, ((px - start[0]) * dx + (py - start[1]) * dy) / length2))
            dist = math.hypot(px - start[0] - t * dx, py - start[1] - t * dy)
        if dist > best_dist:
            best_dist, best_idx = dist, i
    if best_dist > epsilon:
        left = _rdp(points[:best_idx + 1], epsilon)
        right = _rdp(points[best_idx:], epsilon)
        return left[:-1] + right
    return [start, end]


def poly_to_bezier(points: list[tuple[float, float]], tension: float = 0.4) -> str:
    """Catmull-Rom through the polygon, emitted as cubic beziers."""
    if len(points) < 2:
        return ""
    n = len(points)
    parts = [f"M{points[0][0]:.2f},{points[0][1]:.2f}"]
    for i in range(n):
        p0 = points[(i - 1) % n]
        p1 = points[i]
        p2 = points[(i + 1) % n]
        p3 = points[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) * tension / 3, p1[1] + (p2[1] - p0[1]) * tension / 3)
        c2 = (p2[0] - (p3[0] - p1[0]) * tension / 3, p2[1] - (p3[1] - p1[1]) * tension / 3)
        parts.append(f"C{c1[0]:.2f},{c1[1]:.2f} {c2[0]:.2f},{c2[1]:.2f} {p2[0]:.2f},{p2[1]:.2f}")
    parts.append("Z")
    return " ".join(parts)


def glyph_to_vector_path(binary: np.ndarray, comp: Component, epsilon: float) -> tuple[str, int] | None:
    """Trace one component plus its counters, in bbox-local y-down pixels."""
    pad = 2
    lw, lh = comp.w + 2 * pad, comp.h + 2 * pad
    local = np.zeros((lh, lw), dtype=np.uint8)
    local[pad:pad + comp.h, pad:pad + comp.w] = binary[comp.y:comp.y + comp.h, comp.x:comp.x + comp.w]

    ys, xs = np.nonzero(local)
    if len(xs) == 0:
        return None
    start_idx = int(np.argmin(ys * lw + xs))
    sx, sy = int(xs[start_idx]), int(ys[start_idx])

    outer = moore_trace(local, sx, sy)
    if len(outer) < 3:
        return None
    simplified = simplify(outer, epsilon)
    if len(simplified) < 3:
        return None
    outer_pts = [(x - pad, y - pad) for x, y in simplified]
    path = poly_to_bezier(outer_pts)

    reached = flood_fill_bg(local)
    count = 1
    for hole in find_holes(local, reached):
        simple_hole = simplify(hole, epsilon)
        if len(simple_hole) < 3:
            continue
        path += " " + poly_to_bezier([(x - pad, y - pad) for x, y in simple_hole])
        count += 1
    return path, count


def label_char(section: str, index: int, total: int) -> str:
    if section == "caps":
        return chr(65 + index) if total == 26 else f"C{index + 1:02d}"
    if section == "lower":
        return chr(97 + index) if total == 26 else f"c{index + 1:02d}"
    if section == "number":
        return str(index) if total == 10 else f"#{index + 1:02d}"
    return f"S{index + 1:02d}"


# --------------------------------------------------------------------------
# entry point
# --------------------------------------------------------------------------


def prepare_image(img: Image.Image, max_side: int) -> Image.Image:
    img = ImageOps.exif_transpose(img)
    if max(img.size) > max_side:
        scale = max_side / max(img.size)
        img = img.resize((max(1, int(img.width * scale)), max(1, int(img.height * scale))), Image.LANCZOS)
    return img


def trace_image(img: Image.Image, options: TraceOptions | None = None) -> TraceResult:
    opts = options or TraceOptions()
    img = prepare_image(img, opts.max_side)
    w, h = img.size
    gray = to_gray(img)
    gray = gaussian_blur(gray, opts.blur_sigma)

    threshold = opts.threshold if opts.threshold is not None else otsu(gray)
    binary = binarize(gray, threshold, opts.invert)
    area = float(w * h)
    bridged = dilate(binary, opts.dilate_radius)

    comps = [
        c for c in label_components(bridged)
        if opts.min_area_ratio * area <= c.area <= opts.max_area_ratio * area
    ]
    comps = merge_fragments(comps)
    rows = group_rows(comps)

    if not rows:
        return TraceResult(width=w, height=h, threshold=threshold, rows=[], glyphs=[])

    if opts.mode == "dingbat":
        types = ["dingbat"] * len(rows)
    elif opts.mode == "bead":
        # a bead sheet is an A-Z letter sheet drawn with beads
        types = ["caps"] * len(rows)
    else:
        types = auto_classify(rows)
    if opts.row_types:
        for i, override in enumerate(opts.row_types[: len(types)]):
            types[i] = override

    traced_rows: list[TracedRow] = []
    all_glyphs: list[TracedGlyph] = []
    bead_index = 0
    for row, row_type in zip(rows, types, strict=False):
        if row_type == "skip":
            continue
        glyphs: list[TracedGlyph] = []
        total = len(row)
        for idx, comp in enumerate(row):
            traced = glyph_to_vector_path(binary, comp, opts.epsilon)
            if traced is None:
                continue
            path, contours = traced
            if opts.mode == "bead":
                label = chr(ord("A") + bead_index) if bead_index < 26 else f"B{bead_index + 1:02d}"
                bead_index += 1
            elif row_type == "dingbat":
                label = f"D{idx + 1:02d}"
            else:
                label = label_char(row_type, idx, total)
            glyph = TracedGlyph(
                label=label,
                section_type=row_type,
                index=idx,
                bounds={"x": comp.x, "y": comp.y, "w": comp.w, "h": comp.h},
                path=path,
                contours=contours,
            )
            glyphs.append(glyph)
            all_glyphs.append(glyph)
        traced_rows.append(TracedRow(type=row_type, count=len(row), height=int(_median([c.h for c in row])), glyphs=glyphs))

    return TraceResult(width=w, height=h, threshold=threshold, rows=traced_rows, glyphs=all_glyphs)
