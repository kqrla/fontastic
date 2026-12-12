import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useFontStore } from "@/lib/font-store";

export const Route = createFileRoute("/kerning")({
  head: () => ({ meta: [
      { title: "kerning lab - fontasy" },
      { name: "description", content: "explore text size, tracking, and line height in the fontasy kerning lab." },
      { property: "og:title", content: "kerning lab - fontasy" },
      { property: "og:description", content: "explore text size, tracking, and line height in the fontasy kerning lab." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: KerningPage,
});

const presets = ["hamburgerfontsiv", "avavav", "typography is quiet", "the quick brown fox"];

function KerningPage() {
  const font = useFontStore((s) => s.fonts.find((f) => f.id === s.activeFontId)!);
  const [text, setText] = useState(presets[0]);
  const [tracking, setTracking] = useState(0);
  const [size, setSize] = useState(72);
  const [lh, setLh] = useState(1.1);

  return (
    <AppShell title="kerning lab" subtitle="play with spacing. listen to the rhythm.">
      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="paper-card flex min-h-[420px] items-center justify-center p-10">
          <div
            style={{
              fontFamily: font.category === "handwritten" ? "var(--font-hand)" : "var(--font-serif)",
              fontSize: `${size}px`,
              letterSpacing: `${tracking}em`,
              lineHeight: lh,
              textAlign: "center",
              color: "var(--ink)",
            }}
          >
            {text}
          </div>
        </div>
        <div className="paper-card flex flex-col gap-5 p-5">
          <div>
            <div className="mb-2 text-xs text-muted-foreground">test phrase</div>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-2xl pencil-border-soft bg-transparent px-3 py-2 text-sm outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button key={p} onClick={() => setText(p)} className="rounded-full pencil-border-soft px-3 py-1 text-[11px] lowercase text-muted-foreground hover:text-foreground">
                  {p}
                </button>
              ))}
            </div>
          </div>
          <Slider label="size" value={size} min={24} max={160} step={1} onChange={setSize} unit="px" />
          <Slider label="tracking" value={tracking} min={-0.1} max={0.4} step={0.01} onChange={setTracking} unit="em" fixed={2} />
          <Slider label="line height" value={lh} min={0.8} max={2} step={0.05} onChange={setLh} unit="" fixed={2} />
        </div>
      </div>
    </AppShell>
  );
}

function Slider({ label, value, min, max, step, onChange, unit, fixed = 0 }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; unit: string; fixed?: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
        <span className="lowercase">{label}</span>
        <span>{value.toFixed(fixed)}{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="w-full accent-foreground" />
    </div>
  );
}