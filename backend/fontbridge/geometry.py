"""Outline geometry shared by every source adapter and the font builder.

Everything in fontbridge speaks one coordinate system before it is compiled:
font units, y-up, baseline at y=0.  This module owns the conversions:

    svg `d` string  ->  Outline (cubic contours)
    Outline         ->  quadratic contours (TrueType compatible masters)
    quadratic       ->  emboldened / sheared quadratic contours
    quadratic       ->  fontTools glyph

Contours are normalised so outer contours run counter-clockwise and holes run
clockwise (PostScript convention, y-up).  TrueType output reverses them at draw
time, because glyf expects the opposite winding.
"""

from __future__ import annotations

import math
import re
from collections.abc import Iterable, Iterator, Sequence
from dataclasses import dataclass, field

from fontTools.pens.basePen import BasePen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path as _svg_parse_path

Point = tuple[float, float]

_PATH_D_RE = re.compile(r'<path[^>]*\sd="([^"]+)"', re.IGNORECASE)


# --------------------------------------------------------------------------
# segment primitives
# --------------------------------------------------------------------------


@dataclass(frozen=True)
class Line:
    p0: Point
    p1: Point

    def reversed(self) -> Line:
        return Line(self.p1, self.p0)

    def point_at(self, t: float) -> Point:
        return (self.p0[0] + (self.p1[0] - self.p0[0]) * t,
                self.p0[1] + (self.p1[1] - self.p0[1]) * t)

    def flattened(self, tolerance: float) -> list[Point]:
        return [self.p1]


@dataclass(frozen=True)
class Cubic:
    p0: Point
    c1: Point
    c2: Point
    p1: Point

    def reversed(self) -> Cubic:
        return Cubic(self.p1, self.c2, self.c1, self.p0)

    def point_at(self, t: float) -> Point:
        mt = 1.0 - t
        a, b, c, d = mt * mt * mt, 3 * mt * mt * t, 3 * mt * t * t, t * t * t
        return (
            a * self.p0[0] + b * self.c1[0] + c * self.c2[0] + d * self.p1[0],
            a * self.p0[1] + b * self.c1[1] + c * self.c2[1] + d * self.p1[1],
        )

    def flattened(self, tolerance: float) -> list[Point]:
        """Adaptive subdivision; `tolerance` is in font units."""
        out: list[Point] = []
        self._flatten(0.0, 1.0, tolerance, out, 0)
        out.append(self.p1)
        return out

    def _flatten(self, t0: float, t1: float, tol: float, out: list[Point], depth: int) -> None:
        # flatness heuristic: distance of control points from the chord
        p0, p1 = self.point_at(t0), self.point_at(t1)
        c1, c2 = self.point_at((2 * t0 + t1) / 3), self.point_at((t0 + 2 * t1) / 3)
        d1 = _point_line_distance(c1, p0, p1)
        d2 = _point_line_distance(c2, p0, p1)
        if depth >= 12 or max(d1, d2) <= tol:
            out.append(p1)
            return
        tm = (t0 + t1) / 2
        self._flatten(t0, tm, tol, out, depth + 1)
        self._flatten(tm, t1, tol, out, depth + 1)


Segment = Line | Cubic


@dataclass
class Contour:
    segments: list[Segment] = field(default_factory=list)

    def start(self) -> Point | None:
        return self.segments[0].p0 if self.segments else None

    def points(self) -> list[Point]:
        if not self.segments:
            return []
        return [self.segments[0].p0] + [s.p1 for s in self.segments]

    def flatten(self, tolerance: float = 1.0) -> list[Point]:
        if not self.segments:
            return []
        pts = [self.segments[0].p0]
        for seg in self.segments:
            pts.extend(seg.flattened(tolerance))
        if len(pts) > 1 and _close(pts[0], pts[-1]):
            pts.pop()
        return pts

    def signed_area(self) -> float:
        pts = self.flatten(1.0)
        return _polygon_area(pts)

    def bbox(self) -> tuple[float, float, float, float]:
        pts = self.points()
        if not pts:
            return (0.0, 0.0, 0.0, 0.0)
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        return (min(xs), min(ys), max(xs), max(ys))

    def transform(self, matrix: Sequence[float]) -> Contour:
        a, b, c, d, e, f = matrix
        def tx(p: Point) -> Point:
            return (a * p[0] + c * p[1] + e, b * p[0] + d * p[1] + f)
        segs: list[Segment] = []
        for seg in self.segments:
            if isinstance(seg, Line):
                segs.append(Line(tx(seg.p0), tx(seg.p1)))
            else:
                segs.append(Cubic(tx(seg.p0), tx(seg.c1), tx(seg.c2), tx(seg.p1)))
        return Contour(segs)

    def reversed(self) -> Contour:
        return Contour([seg.reversed() for seg in reversed(self.segments)])

    def draw(self, pen: BasePen) -> None:
        if not self.segments:
            return
        pen.moveTo(self.segments[0].p0)
        for seg in self.segments:
            if isinstance(seg, Line):
                pen.lineTo(seg.p1)
            else:
                pen.curveTo(seg.c1, seg.c2, seg.p1)
        pen.closePath()


@dataclass
class Outline:
    contours: list[Contour] = field(default_factory=list)

    # -- queries -----------------------------------------------------------
    def is_empty(self) -> bool:
        return not any(c.segments for c in self.contours)

    def bbox(self) -> tuple[float, float, float, float]:
        boxes = [c.bbox() for c in self.contours if c.segments]
        if not boxes:
            return (0.0, 0.0, 0.0, 0.0)
        return (
            min(b[0] for b in boxes),
            min(b[1] for b in boxes),
            max(b[2] for b in boxes),
            max(b[3] for b in boxes),
        )

    def true_bbox(self, tolerance: float = 0.5) -> tuple[float, float, float, float]:
        """Bounding box of the actual curve, not of the control points."""
        points = [p for c in self.contours if c.segments for p in c.flatten(tolerance)]
        if not points:
            return (0.0, 0.0, 0.0, 0.0)
        xs = [p[0] for p in points]
        ys = [p[1] for p in points]
        return (min(xs), min(ys), max(xs), max(ys))

    def ink_width(self) -> float:
        x0, _, x1, _ = self.bbox()
        return x1 - x0

    def signed_areas(self) -> list[float]:
        return [c.signed_area() for c in self.contours]

    # -- edits -------------------------------------------------------------
    def transform(self, matrix: Sequence[float]) -> Outline:
        return Outline([c.transform(matrix) for c in self.contours])

    def translate(self, dx: float, dy: float) -> Outline:
        return self.transform((1, 0, 0, 1, dx, dy))

    def scale(self, sx: float, sy: float | None = None) -> Outline:
        return self.transform((sx, 0, 0, sx if sy is None else sy, 0, 0))

    def shear(self, degrees: float) -> Outline:
        return self.transform((1, 0, math.tan(math.radians(degrees)), 1, 0, 0))

    def reversed(self) -> Outline:
        return Outline([c.reversed() for c in self.contours])

    def draw(self, pen: BasePen) -> None:
        for contour in self.contours:
            contour.draw(pen)

    # -- serialisation -----------------------------------------------------
    def to_svg_path(self, precision: int = 2) -> str:
        parts: list[str] = []
        for contour in self.contours:
            if not contour.segments:
                continue
            p0 = contour.segments[0].p0
            parts.append(f"M{_n(p0[0], precision)},{_n(p0[1], precision)}")
            for seg in contour.segments:
                if isinstance(seg, Line):
                    parts.append(f"L{_n(seg.p1[0], precision)},{_n(seg.p1[1], precision)}")
                else:
                    parts.append(
                        "C"
                        f"{_n(seg.c1[0], precision)},{_n(seg.c1[1], precision)} "
                        f"{_n(seg.c2[0], precision)},{_n(seg.c2[1], precision)} "
                        f"{_n(seg.p1[0], precision)},{_n(seg.p1[1], precision)}"
                    )
            parts.append("Z")
        return " ".join(parts)


# --------------------------------------------------------------------------
# svg path parsing
# --------------------------------------------------------------------------


class OutlinePen(BasePen):
    """Collects cubic segments from any fontTools pen source."""

    def __init__(self) -> None:
        super().__init__(None)
        self.outline = Outline()
        self._contour = Contour()

    def _moveTo(self, pt: Point) -> None:
        self._flush()
        self._contour = Contour()
        self._start = pt

    def _lineTo(self, pt: Point) -> None:
        self._contour.segments.append(Line(self._getCurrentPoint(), pt))

    def _curveToOne(self, p1: Point, p2: Point, p3: Point) -> None:
        self._contour.segments.append(Cubic(self._getCurrentPoint(), p1, p2, p3))

    def _qCurveToOne(self, p1: Point, p2: Point) -> None:
        p0 = self._getCurrentPoint()
        self._contour.segments.append(Cubic(
            p0,
            (p0[0] + 2.0 / 3.0 * (p1[0] - p0[0]), p0[1] + 2.0 / 3.0 * (p1[1] - p0[1])),
            (p2[0] + 2.0 / 3.0 * (p1[0] - p2[0]), p2[1] + 2.0 / 3.0 * (p1[1] - p2[1])),
            p2,
        ))

    def _closePath(self) -> None:
        self._close()

    def _endPath(self) -> None:
        self._close()

    def _close(self) -> None:
        if self._contour.segments:
            last = self._contour.segments[-1].p1
            if not _close(last, self._contour.segments[0].p0):
                self._contour.segments.append(Line(last, self._contour.segments[0].p0))
        self._flush()

    def _flush(self) -> None:
        if self._contour.segments:
            self.outline.contours.append(self._contour)
        self._contour = Contour()


def parse_svg_path(d: str) -> Outline:
    """Parse an SVG path (full command set, including arcs) into cubic contours."""
    if not d or not d.strip():
        return Outline()
    pen = OutlinePen()
    _svg_parse_path(d, pen)
    pen._close()
    return pen.outline


def parse_svg_document(text: str) -> Outline:
    """Parse a whole SVG document (path/rect/circle/polygon/...) into contours."""
    from fontTools.svgLib.path import SVGPath

    pen = OutlinePen()
    try:
        SVGPath.fromstring(text).draw(pen)
    except Exception:  # noqa: BLE001 - malformed svg is a caller problem
        pen = OutlinePen()
        for match in _PATH_D_RE.finditer(text):
            _svg_parse_path(match.group(1), pen)
    pen._close()
    return pen.outline


def outline_from_rect(x0: float, y0: float, x1: float, y1: float) -> Outline:
    return Outline([Contour([
        Line((x0, y0), (x1, y0)),
        Line((x1, y0), (x1, y1)),
        Line((x1, y1), (x0, y1)),
        Line((x0, y1), (x0, y0)),
    ])])


# --------------------------------------------------------------------------
# winding normalisation
# --------------------------------------------------------------------------


def normalize_winding(outline: Outline, outer_ccw: bool = True) -> Outline:
    """Make outer contours run CCW and holes CW (or the opposite).

    Nesting depth decides which is which, so a glyph drawn with holes and no
    regard for direction still compiles to a correct shape.
    """
    contours = [c for c in outline.contours if c.segments]
    if not contours:
        return Outline()

    polys = [c.flatten(1.0) for c in contours]
    depths = nesting_depths(outline)

    out: list[Contour] = []
    for contour, poly, depth in zip(contours, polys, depths, strict=False):
        want_ccw = (depth % 2 == 0) == outer_ccw
        is_ccw = _polygon_area(poly) > 0
        out.append(contour if want_ccw == is_ccw else contour.reversed())
    return Outline(out)


def nesting_depths(outline: Outline) -> list[int]:
    """How many contours enclose each contour (even = filled, odd = hole)."""
    contours = [c for c in outline.contours if c.segments]
    polys = [c.flatten(1.0) for c in contours]
    depths: list[int] = []
    for i, poly in enumerate(polys):
        probe = _probe_point(poly) or _interior_point(poly)
        depth = 0
        if probe is not None:
            for j, other in enumerate(polys):
                if i != j and _point_in_polygon(probe, other):
                    depth += 1
        depths.append(depth)
    return depths


# --------------------------------------------------------------------------
# quadratic (TrueType compatible) outlines
# --------------------------------------------------------------------------


@dataclass
class QuadPoint:
    pt: Point
    on: bool


@dataclass
class QuadContour:
    points: list[QuadPoint]

    def reversed(self) -> QuadContour:
        if not self.points:
            return QuadContour([])
        return QuadContour([self.points[0], *reversed(self.points[1:])])

    def bbox(self) -> tuple[float, float, float, float]:
        xs = [p.pt[0] for p in self.points]
        ys = [p.pt[1] for p in self.points]
        return (min(xs), min(ys), max(xs), max(ys))


@dataclass
class QuadOutline:
    contours: list[QuadContour]

    def bbox(self) -> tuple[float, float, float, float]:
        boxes = [c.bbox() for c in self.contours if c.points]
        if not boxes:
            return (0.0, 0.0, 0.0, 0.0)
        return (
            min(b[0] for b in boxes),
            min(b[1] for b in boxes),
            max(b[2] for b in boxes),
            max(b[3] for b in boxes),
        )

    def translate(self, dx: float, dy: float) -> QuadOutline:
        return QuadOutline([
            QuadContour([QuadPoint((p.pt[0] + dx, p.pt[1] + dy), p.on) for p in c.points])
            for c in self.contours
        ])

    def shear(self, degrees: float) -> QuadOutline:
        k = math.tan(math.radians(degrees))
        return QuadOutline([
            QuadContour([QuadPoint((p.pt[0] + k * p.pt[1], p.pt[1]), p.on) for p in c.points])
            for c in self.contours
        ])

    def embolden(self, amount: float) -> QuadOutline:
        """Offset every point along its normal, keeping the point structure.

        Same topology in, same topology out: that is what makes the weight
        masters interpolatable (gvar) instead of four unrelated outlines.
        """
        if abs(amount) < 1e-9:
            return self
        out: list[QuadContour] = []
        for contour in self.contours:
            pts = contour.points
            n = len(pts)
            if n < 2:
                continue
            # outward is the right-hand normal for a counter-clockwise contour
            area = _polygon_area([p.pt for p in pts])
            sign = 1.0 if area >= 0 else -1.0
            new_pts: list[QuadPoint] = []
            for i, qp in enumerate(pts):
                prev = pts[(i - 1) % n].pt
                nxt = pts[(i + 1) % n].pt
                dx, dy = nxt[0] - prev[0], nxt[1] - prev[1]
                length = math.hypot(dx, dy) or 1.0
                # right-hand normal; outward for a CCW outer contour in y-up
                nx, ny = sign * dy / length, -sign * dx / length
                new_pts.append(QuadPoint((qp.pt[0] + nx * amount, qp.pt[1] + ny * amount), qp.on))
            out.append(QuadContour(new_pts))
        return QuadOutline(out)

    def to_tt_glyph(self, reverse: bool = True):
        """Build a fontTools glyf glyph (TrueType wants outer contours CW)."""
        pen = TTGlyphPen(None)
        contours = self.contours
        if reverse:
            contours = [c.reversed() for c in contours]
        for contour in contours:
            pts = contour.points
            if len(pts) < 2:
                continue
            pen.moveTo(pts[0].pt)
            offs: list[Point] = []
            for qp in pts[1:]:
                if qp.on:
                    if offs:
                        pen.qCurveTo(*offs, qp.pt)
                        offs = []
                    else:
                        pen.lineTo(qp.pt)
                else:
                    offs.append(qp.pt)
            if offs:
                pen.qCurveTo(*offs, pts[0].pt)
            pen.closePath()
        return pen.glyph()

    def to_outline(self) -> Outline:
        """Exact quadratic -> cubic conversion, back to the neutral model."""
        contours: list[Contour] = []
        for contour in self.contours:
            pts = contour.points
            if len(pts) < 2:
                continue
            segs: list[Segment] = []
            current = pts[0].pt
            offs: list[Point] = []
            for qp in pts[1:]:
                if qp.on:
                    if offs:
                        segs.extend(_quad_run(current, offs, qp.pt))
                        offs = []
                        current = qp.pt
                    else:
                        segs.append(Line(current, qp.pt))
                        current = qp.pt
                else:
                    offs.append(qp.pt)
            if offs:
                segs.extend(_quad_run(current, offs, pts[0].pt))
            if segs:
                contours.append(Contour(segs))
        return Outline(contours)


def _quad_run(start: Point, offs: list[Point], end: Point) -> list[Cubic]:
    """A run of off-curve points implies on-curve points at their midpoints."""
    out: list[Cubic] = []
    cur = start
    for i, off in enumerate(offs):
        target = end if i == len(offs) - 1 else ((off[0] + offs[i + 1][0]) / 2, (off[1] + offs[i + 1][1]) / 2)
        out.append(Cubic(
            cur,
            (cur[0] + 2.0 / 3.0 * (off[0] - cur[0]), cur[1] + 2.0 / 3.0 * (off[1] - cur[1])),
            (target[0] + 2.0 / 3.0 * (off[0] - target[0]), target[1] + 2.0 / 3.0 * (off[1] - target[1])),
            target,
        ))
        cur = target
    return out


def to_quadratic(outline: Outline, max_err: float = 0.6) -> QuadOutline:
    """Convert cubic contours to quadratics once, deterministically.

    Every weight/slant master is derived from this single skeleton, so all
    masters share point counts and gvar interpolation is valid.
    """
    rec = RecordingPen()
    outline.draw(Cu2QuPen(rec, max_err=max_err, reverse_direction=False))
    contours: list[QuadContour] = []
    current: list[QuadPoint] = []
    for op, args in rec.value:
        if op == "moveTo":
            if current:
                contours.append(QuadContour(current))
            current = [QuadPoint(args[0], True)]
        elif op == "lineTo":
            current.append(QuadPoint(args[0], True))
        elif op == "qCurveTo":
            pts = list(args)
            if pts and pts[-1] is None:
                pts = pts[:-1]
                if current and pts:
                    start = current[0].pt
                    implied = ((pts[-1][0] + start[0]) / 2, (pts[-1][1] + start[1]) / 2)
                    for p in pts:
                        current.append(QuadPoint(p, False))
                    current.append(QuadPoint(implied, True))
            else:
                for p in pts[:-1]:
                    current.append(QuadPoint(p, False))
                if pts:
                    current.append(QuadPoint(pts[-1], True))
        elif op == "curveTo":
            # cu2qu should never emit cubics; convert defensively
            p0 = current[-1].pt if current else args[0]
            current.append(QuadPoint(args[2], True))
            current[-1] = QuadPoint(args[2], True)
            _ = p0
        elif op in ("closePath", "endPath"):
            if current:
                contours.append(QuadContour(current))
            current = []
    if current:
        contours.append(QuadContour(current))
    return QuadOutline([c for c in contours if len(c.points) >= 2])


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------


def _n(value: float, precision: int) -> str:
    text = f"{value:.{precision}f}".rstrip("0").rstrip(".")
    return text if text not in ("", "-0") else "0"


def _close(a: Point, b: Point, eps: float = 1e-6) -> bool:
    return abs(a[0] - b[0]) <= eps and abs(a[1] - b[1]) <= eps


def _polygon_area(poly: list[Point]) -> float:
    if len(poly) < 3:
        return 0.0
    total = 0.0
    for i in range(len(poly)):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % len(poly)]
        total += x0 * y1 - x1 * y0
    return total / 2.0


def _point_line_distance(p: Point, a: Point, b: Point) -> float:
    dx, dy = b[0] - a[0], b[1] - a[1]
    length2 = dx * dx + dy * dy
    if not length2:
        return math.hypot(p[0] - a[0], p[1] - a[1])
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length2))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def _point_in_polygon(p: Point, poly: list[Point]) -> bool:
    inside = False
    n = len(poly)
    if n < 3:
        return False
    x, y = p
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y):
            x_cross = xi + (y - yi) * (xj - xi) / ((yj - yi) or 1e-12)
            if x < x_cross:
                inside = not inside
        j = i
    return inside


def _probe_point(poly: list[Point], eps: float | None = None) -> Point | None:
    """A point just inside the contour boundary.

    The centroid is wrong for ring-shaped contours (it can fall in the hole),
    so step off the longest edge along the inward normal instead.
    """
    n = len(poly)
    if n < 3:
        return None
    best_i, best_len = 0, -1.0
    for i in range(n):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % n]
        length = math.hypot(x1 - x0, y1 - y0)
        if length > best_len:
            best_i, best_len = i, length
    if best_len <= 0:
        return None
    x0, y0 = poly[best_i]
    x1, y1 = poly[(best_i + 1) % n]
    dx, dy = (x1 - x0) / best_len, (y1 - y0) / best_len
    inward = (-dy, dx) if _polygon_area(poly) > 0 else (dy, -dx)
    step = eps if eps is not None else max(0.01, min(1.0, best_len * 0.05))
    for factor in (1.0, 0.25, 0.05):
        probe = ((x0 + x1) / 2 + inward[0] * step * factor,
                 (y0 + y1) / 2 + inward[1] * step * factor)
        if _point_in_polygon(probe, poly):
            return probe
    return None


def _interior_point(poly: list[Point]) -> Point | None:
    """A point guaranteed to be inside a (possibly concave) polygon."""
    if len(poly) < 3:
        return None
    xs = [p[0] for p in poly]
    ys = [p[1] for p in poly]
    cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
    if _point_in_polygon((cx, cy), poly):
        return (cx, cy)
    y_scan = (min(ys) + max(ys)) / 2.0
    crossings: list[float] = []
    n = len(poly)
    for i in range(n):
        (x0, y0), (x1, y1) = poly[i], poly[(i + 1) % n]
        if (y0 > y_scan) != (y1 > y_scan):
            crossings.append(x0 + (y_scan - y0) * (x1 - x0) / ((y1 - y0) or 1e-12))
    crossings.sort()
    for i in range(0, len(crossings) - 1, 2):
        probe = ((crossings[i] + crossings[i + 1]) / 2.0, y_scan)
        if _point_in_polygon(probe, poly):
            return probe
    return None


def iter_points(outline: Outline) -> Iterator[Point]:
    for contour in outline.contours:
        yield from contour.points()


def bounds_of(outlines: Iterable[Outline]) -> tuple[float, float, float, float]:
    boxes = [o.bbox() for o in outlines if not o.is_empty()]
    if not boxes:
        return (0.0, 0.0, 0.0, 0.0)
    return (
        min(b[0] for b in boxes),
        min(b[1] for b in boxes),
        max(b[2] for b in boxes),
        max(b[3] for b in boxes),
    )
