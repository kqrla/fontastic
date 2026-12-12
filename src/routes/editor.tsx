import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, useEffect, useMemo } from "react";
import {
  PenTool,
  Eraser,
  Undo2,
  Redo2,
  Save,
  Trash2,
  Download,
  Spline,
  ImagePlus,
  ImageOff,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFontStore } from "@/lib/font-store";
import { downloadFont } from "@/lib/font-engine";

export const Route = createFileRoute("/editor")({
  head: () => ({
    meta: [
      { title: "glyph editor - fontasy" },
      { name: "description", content: "draw and shape a single glyph on a paper canvas." },
    
      { property: "og:title", content: "glyph editor - fontasy" },
      { property: "og:description", content: "draw and shape a single glyph on a paper canvas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EditorPage,
});

// the canvas works in screen pixels. on save we convert to font-units (1000 upm)
// with y flipped so the font baseline matches what opentype expects.
const CANVAS = 520;
const BASELINE_Y = 380; // y of baseline within canvas
const CAP_Y = 100;

function EditorPage() {
  const font = useFontStore((s) => s.fonts.find((f) => f.id === s.activeFontId)!);
  const ch = useFontStore((s) => s.activeGlyph);
  const updateGlyphPath = useFontStore((s) => s.updateGlyphPath);

  const setGlyphImage = useFontStore((s) => s.setGlyphImage);

  const [strokes, setStrokes] = useState<{ x: number; y: number }[][]>([]);
  const [history, setHistory] = useState<{ x: number; y: number }[][][]>([]);
  const [redoStack, setRedoStack] = useState<{ x: number; y: number }[][][]>([]);
  const [tool, setTool] = useState<"pen" | "erase" | "vector">("pen");
  // vector mode: subpaths of canvas-space nodes parsed from saved glyph path
  const [nodes, setNodes] = useState<{ x: number; y: number }[][]>([]);
  const [drag, setDrag] = useState<{ sub: number; idx: number } | null>(null);
  const drawing = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStrokes([]);
    setHistory([]);
    setRedoStack([]);
  }, [ch, font.id]);

  // when entering vector mode, parse saved glyph path back into nodes
  useEffect(() => {
    if (tool !== "vector") return;
    const d = font.glyphs[ch]?.path ?? "";
    setNodes(parsePathToNodes(d));
  }, [tool, ch, font.id, font.glyphs]);

  const pointer = (e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS,
    };
  };

  const onDown = (e: React.PointerEvent) => {
    if (tool === "vector") return;
    drawing.current = true;
    setHistory((h) => [...h, strokes]);
    setRedoStack([]);
    if (tool === "pen") {
      setStrokes((s) => [...s, [pointer(e)]]);
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (tool === "vector") {
      if (!drag) return;
      const p = pointer(e);
      setNodes((subs) =>
        subs.map((sub, i) =>
          i !== drag.sub ? sub : sub.map((pt, j) => (j !== drag.idx ? pt : p)),
        ),
      );
      return;
    }
    if (!drawing.current) return;
    if (tool === "pen") {
      setStrokes((s) => {
        const next = s.slice();
        const last = next[next.length - 1];
        last.push(pointer(e));
        return next;
      });
    } else {
      const p = pointer(e);
      setStrokes((s) =>
        s.filter((stroke) => !stroke.some((pt) => Math.hypot(pt.x - p.x, pt.y - p.y) < 18)),
      );
    }
  };
  const onUp = () => {
    drawing.current = false;
    if (tool === "vector" && drag) {
      // persist vector edits
      const d = nodesToPath(nodes);
      if (d) updateGlyphPath(font.id, ch, d);
      setDrag(null);
    }
  };

  const undo = () => {
    if (history.length === 0) return;
    setRedoStack((r) => [strokes, ...r]);
    setStrokes(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  };
  const redo = () => {
    if (redoStack.length === 0) return;
    setHistory((h) => [...h, strokes]);
    setStrokes(redoStack[0]);
    setRedoStack((r) => r.slice(1));
  };
  const clear = () => {
    setHistory((h) => [...h, strokes]);
    setStrokes([]);
  };

  const strokesToPath = (px = false) => {
    // build a thick stroke outline via simple offset rectangles per segment.
    // for v1 we use the stroke path itself; on save we generate a closed
    // filled outline approximating the pen width.
    return strokes
      .map((stroke) => {
        if (stroke.length === 0) return "";
        const head = `M ${stroke[0].x.toFixed(1)} ${stroke[0].y.toFixed(1)}`;
        const rest = stroke
          .slice(1)
          .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(" ");
        return head + " " + rest;
      })
      .join(" ");
  };

  const save = () => {
    if (tool === "vector") {
      const d = nodesToPath(nodes);
      if (d) updateGlyphPath(font.id, ch, d);
      return;
    }
    // convert canvas pixels to font units (1000 upm). flip y so baseline maps correctly.
    const scale = 1000 / CANVAS;
    const fontUnits: string[] = [];
    for (const stroke of strokes) {
      if (stroke.length < 2) continue;
      // build a closed outline by walking forward and back with offset of `w`
      const w = 28; // pen width in canvas px
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let i = 0; i < stroke.length; i++) {
        const p = stroke[i];
        const prev = stroke[Math.max(0, i - 1)];
        const next = stroke[Math.min(stroke.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        left.push([p.x + nx * w / 2, p.y + ny * w / 2]);
        right.push([p.x - nx * w / 2, p.y - ny * w / 2]);
      }
      const toFu = ([x, y]: [number, number]) =>
        `${(x * scale).toFixed(0)} ${((CANVAS - y) * scale).toFixed(0)}`;
      let d = `M ${toFu(left[0])}`;
      for (let i = 1; i < left.length; i++) d += ` L ${toFu(left[i])}`;
      for (let i = right.length - 1; i >= 0; i--) d += ` L ${toFu(right[i])}`;
      d += " Z";
      fontUnits.push(d);
    }
    const combined = fontUnits.join(" ");
    updateGlyphPath(font.id, ch, combined);
  };

  const onImportImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setGlyphImage(font.id, ch, String(reader.result));
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const glyphImage = font.glyphs[ch]?.image ?? null;
  const savedPathCanvas = useMemo(
    () => nodesToCanvasPath(parsePathToNodes(font.glyphs[ch]?.path ?? "")),
    [font.glyphs, ch],
  );

  return (
    <AppShell
      title="glyph editor"
      subtitle={`drawing ${ch} for ${font.name}. take your time.`}
      backTo="/glyphs"
      actions={
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onImportImage}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="paper-card inline-flex items-center gap-2 px-4 py-2 text-sm"
          >
            <ImagePlus size={14} /> import image
          </button>
          {glyphImage && (
            <button
              onClick={() => setGlyphImage(font.id, ch, null)}
              className="paper-card inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              <ImageOff size={14} /> remove
            </button>
          )}
          <button onClick={save} className="paper-card inline-flex items-center gap-2 px-4 py-2 text-sm">
            <Save size={14} /> save glyph
          </button>
          <button
            onClick={() => downloadFont(font, "ttf")}
            className="blob-btn inline-flex items-center gap-2 bg-foreground px-4 py-2 text-sm text-background"
          >
            <Download size={14} /> export ttf
          </button>
        </>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[80px_1fr_280px]">
        {/* left toolbar */}
        <div className="paper-card flex flex-row gap-2 p-3 lg:flex-col">
          {[
            { id: "pen" as const, icon: PenTool, label: "pen" },
            { id: "erase" as const, icon: Eraser, label: "erase" },
            { id: "vector" as const, icon: Spline, label: "vector" },
          ].map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTool(t.id)}
                title={t.label}
                className={`grid h-12 w-12 place-items-center rounded-2xl ${
                  active ? "marker-blush" : "hover:bg-secondary"
                }`}
              >
                <Icon size={18} strokeWidth={1.6} />
              </button>
            );
          })}
          <div className="my-2 border-b border-dashed border-border lg:w-full" />
          <button onClick={undo} title="undo" className="grid h-12 w-12 place-items-center rounded-2xl hover:bg-secondary">
            <Undo2 size={18} strokeWidth={1.6} />
          </button>
          <button onClick={redo} title="redo" className="grid h-12 w-12 place-items-center rounded-2xl hover:bg-secondary">
            <Redo2 size={18} strokeWidth={1.6} />
          </button>
          <button onClick={clear} title="clear" className="grid h-12 w-12 place-items-center rounded-2xl hover:bg-secondary">
            <Trash2 size={18} strokeWidth={1.6} />
          </button>
        </div>

        {/* canvas */}
        <div className="paper-card relative overflow-hidden p-6">
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>glyph {ch} . U+{ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}</span>
            <span>{strokes.length} strokes</span>
          </div>
          <div className="mx-auto aspect-square w-full max-w-[640px] paper-card overflow-hidden">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${CANVAS} ${CANVAS}`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerLeave={onUp}
              className="block h-full w-full touch-none"
              style={{ background: "var(--paper-deep)" }}
            >
              {glyphImage && (
                <image
                  href={glyphImage}
                  x={0}
                  y={0}
                  width={CANVAS}
                  height={CANVAS}
                  opacity={0.35}
                  preserveAspectRatio="xMidYMid meet"
                />
              )}
              {/* guides */}
              <line x1="0" x2={CANVAS} y1={CAP_Y} y2={CAP_Y} stroke="var(--color-border)" strokeDasharray="4 6" />
              <line x1="0" x2={CANVAS} y1={(CAP_Y + BASELINE_Y) / 2} y2={(CAP_Y + BASELINE_Y) / 2} stroke="var(--color-border)" strokeDasharray="2 6" />
              <line x1="0" x2={CANVAS} y1={BASELINE_Y} y2={BASELINE_Y} stroke="var(--ink)" strokeOpacity="0.35" />
              <line x1="0" x2={CANVAS} y1={BASELINE_Y + 80} y2={BASELINE_Y + 80} stroke="var(--color-border)" strokeDasharray="4 6" />

              <text x="6" y={CAP_Y - 4} fontSize="10" fill="var(--pencil)" fontFamily="var(--font-hand)">cap</text>
              <text x="6" y={BASELINE_Y - 4} fontSize="10" fill="var(--pencil)" fontFamily="var(--font-hand)">baseline</text>

              {tool === "vector" ? (
                <>
                  <path d={nodesToCanvasPath(nodes)} fill="var(--ink)" fillOpacity="0.85" />
                  {nodes.map((sub, si) =>
                    sub.map((pt, i) => (
                      <circle
                        key={`${si}-${i}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={6}
                        fill="var(--paper)"
                        stroke="var(--ink)"
                        strokeWidth={1.5}
                        className="cursor-grab"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          (e.target as SVGCircleElement).setPointerCapture(e.pointerId);
                          setDrag({ sub: si, idx: i });
                        }}
                      />
                    )),
                  )}
                </>
              ) : (
                <>
                  {savedPathCanvas && (
                    <path d={savedPathCanvas} fill="var(--ink)" fillOpacity="0.18" />
                  )}
                  <path
                    d={strokesToPath()}
                    fill="none"
                    stroke="var(--ink)"
                    strokeWidth="28"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
            </svg>
          </div>
        </div>

        {/* inspector */}
        <div className="paper-card flex flex-col gap-4 p-5">
          <div>
            <div className="text-xs text-muted-foreground">glyph</div>
            <div className="font-hand text-3xl">{ch}</div>
            <div className="text-xs text-muted-foreground">U+{ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}</div>
          </div>
          <div className="border-b border-dashed border-border" />
          <Field label="advance width" value={`${font.glyphs[ch]?.width ?? 600}`} />
          <Field label="left bearing" value="60" />
          <Field label="right bearing" value="60" />
          <Field label="slant" value="0" />
          <div className="border-b border-dashed border-border" />
          <div>
            <div className="mb-2 text-xs text-muted-foreground">alternates</div>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="pencil-border-soft grid h-14 w-14 place-items-center text-2xl" style={{ fontFamily: "var(--font-serif)" }}>
                  {ch}
                </div>
              ))}
              <div className="pencil-border-soft grid h-14 w-14 place-items-center text-muted-foreground" style={{ borderStyle: "dashed" }}>
                +
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground lowercase">{label}</div>
      <div className="mt-1 rounded-xl pencil-border-soft px-3 py-2 text-sm">{value}</div>
    </div>
  );
}

// ============ vector helpers ============
const SCALE = 1000 / CANVAS;

// parse a saved glyph path (font-units, y-up, "M x y L x y ... Z" subpaths)
// back into canvas-space node arrays.
function parsePathToNodes(d: string): { x: number; y: number }[][] {
  if (!d) return [];
  const subs: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  const tokens = d.match(/[MLZ][^MLZ]*/gi) ?? [];
  for (const t of tokens) {
    const cmd = t[0].toUpperCase();
    const nums = t.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd === "M") {
      if (current.length) subs.push(current);
      current = [{ x: nums[0] / SCALE, y: CANVAS - nums[1] / SCALE }];
    } else if (cmd === "L") {
      for (let i = 0; i < nums.length; i += 2) {
        current.push({ x: nums[i] / SCALE, y: CANVAS - nums[i + 1] / SCALE });
      }
    } else if (cmd === "Z") {
      if (current.length) subs.push(current);
      current = [];
    }
  }
  if (current.length) subs.push(current);
  return subs;
}

// nodes (canvas space) -> font-units path string for storage
function nodesToPath(subs: { x: number; y: number }[][]): string {
  const parts: string[] = [];
  for (const sub of subs) {
    if (sub.length < 2) continue;
    const head = sub[0];
    let d = `M ${(head.x * SCALE).toFixed(0)} ${((CANVAS - head.y) * SCALE).toFixed(0)}`;
    for (let i = 1; i < sub.length; i++) {
      const p = sub[i];
      d += ` L ${(p.x * SCALE).toFixed(0)} ${((CANVAS - p.y) * SCALE).toFixed(0)}`;
    }
    d += " Z";
    parts.push(d);
  }
  return parts.join(" ");
}

// nodes (canvas space) -> canvas-space path string for preview rendering
function nodesToCanvasPath(subs: { x: number; y: number }[][]): string {
  const parts: string[] = [];
  for (const sub of subs) {
    if (sub.length < 2) continue;
    let d = `M ${sub[0].x.toFixed(1)} ${sub[0].y.toFixed(1)}`;
    for (let i = 1; i < sub.length; i++) {
      d += ` L ${sub[i].x.toFixed(1)} ${sub[i].y.toFixed(1)}`;
    }
    d += " Z";
    parts.push(d);
  }
  return parts.join(" ");
}