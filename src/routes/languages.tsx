import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/languages")({
  head: () => ({ meta: [
      { title: "languages - fontasy" },
      { name: "description", content: "explore unicode script packs and multilingual font coverage in fontasy." },
      { property: "og:title", content: "languages - fontasy" },
      { property: "og:description", content: "explore unicode script packs and multilingual font coverage in fontasy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: LangPage,
});

const scripts = [
  { id: "latin", label: "latin extended", sample: "Aa Bb Cc", count: 220, marker: "marker-mint" },
  { id: "greek", label: "greek", sample: "α β γ", count: 130, marker: "marker-lavender" },
  { id: "cyrillic", label: "cyrillic", sample: "А Б В", count: 256, marker: "marker-peach" },
  { id: "arabic", label: "arabic", sample: "ا ب ت", count: 410, marker: "marker-butter" },
  { id: "devanagari", label: "devanagari", sample: "अ आ इ", count: 320, marker: "marker-blush" },
  { id: "kana", label: "japanese kana", sample: "あ い う", count: 184, marker: "marker-mint" },
  { id: "hangul", label: "hangul", sample: "가 나 다", count: 2350, marker: "marker-lavender" },
  { id: "hebrew", label: "hebrew", sample: "א ב ג", count: 88, marker: "marker-peach" },
  { id: "thai", label: "thai", sample: "ก ข ค", count: 130, marker: "marker-butter" },
];

function LangPage() {
  const [enabled, setEnabled] = useState<Record<string, boolean>>({ latin: true });
  return (
    <AppShell title="languages" subtitle="add a script pack the way you tuck a sticker into a planner.">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {scripts.map((s) => {
          const on = !!enabled[s.id];
          return (
            <div key={s.id} className="paper-card overflow-hidden">
              <div className={`flex h-36 items-center justify-center ${s.marker}`}>
                <span className="font-serif-display text-5xl">{s.sample}</span>
              </div>
              <div className="p-5">
                <div className="flex items-baseline justify-between">
                  <span className="font-hand text-2xl">{s.label}</span>
                  <span className="text-xs text-muted-foreground">{s.count} glyphs</span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full marker-blush" style={{ width: on ? "8%" : "0%" }} />
                </div>
                <button
                  onClick={() => setEnabled((e) => ({ ...e, [s.id]: !e[s.id] }))}
                  className={`mt-4 w-full rounded-2xl px-4 py-2 text-sm lowercase ${on ? "bg-foreground text-background" : "pencil-border-soft"}`}
                >
                  {on ? "enabled" : "add to font"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}