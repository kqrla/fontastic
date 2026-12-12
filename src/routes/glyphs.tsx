import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFontStore } from "@/lib/font-store";

export const Route = createFileRoute("/glyphs")({
  head: () => ({
    meta: [
      { title: "glyphs - fontasy" },
      { name: "description", content: "organise glyphs like a sticker collection." },
    
      { property: "og:title", content: "glyphs - fontasy" },
      { property: "og:description", content: "organise glyphs like a sticker collection." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GlyphsPage,
});

const tabs = [
  { id: "upper", label: "uppercase", range: [0x41, 0x5a] as const },
  { id: "lower", label: "lowercase", range: [0x61, 0x7a] as const },
  { id: "numbers", label: "numbers", range: [0x30, 0x39] as const },
  { id: "punct", label: "punctuation", range: [0x21, 0x2f] as const },
] as const;

function GlyphsPage() {
  const font = useFontStore((s) => s.fonts.find((f) => f.id === s.activeFontId)!);
  const setActiveGlyph = useFontStore((s) => s.setActiveGlyph);
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("upper");
  const [q, setQ] = useState("");

  const current = tabs.find((t) => t.id === tab)!;

  const tiles = useMemo(() => {
    const out: { ch: string; code: number; done: boolean }[] = [];
    for (let i = current.range[0]; i <= current.range[1]; i++) {
      const ch = String.fromCharCode(i);
      const g = font.glyphs[ch];
      if (q && !(ch.toLowerCase().includes(q.toLowerCase()) || i.toString(16).includes(q.toLowerCase()))) continue;
      out.push({ ch, code: i, done: !!g?.path });
    }
    return out;
  }, [font, tab, q, current]);

  return (
    <AppShell
      title="glyphs"
      subtitle={`editing ${font.name}. tap any tile to draw the glyph.`}
      actions={
        <button className="blob-btn inline-flex items-center gap-2 bg-foreground px-4 py-2 text-sm text-background">
          <Plus size={14} /> add glyph
        </button>
      }
    >
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="paper-card flex items-center gap-2 px-4 py-2.5">
          <Search size={16} className="text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="search glyph or unicode"
            className="w-64 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-1.5 text-sm lowercase ${
                tab === t.id ? "marker-lavender" : "pencil-border-soft text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
        {tiles.map((t) => (
          <Link
            key={t.code}
            to="/editor"
            onClick={() => setActiveGlyph(t.ch)}
            className={`group relative aspect-square overflow-hidden ${
              t.done ? "paper-card" : "pencil-border-soft"
            } ${t.done ? "" : "border-dashed"} flex flex-col items-center justify-center text-center transition hover:-translate-y-0.5`}
            style={t.done ? undefined : { borderStyle: "dashed", background: "transparent" }}
          >
            <span
              className={`text-4xl ${t.done ? "" : "text-muted-foreground/40"}`}
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {t.ch}
            </span>
            <span className="absolute bottom-1.5 left-0 right-0 text-[10px] text-muted-foreground">
              U+{t.code.toString(16).toUpperCase().padStart(4, "0")}
            </span>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}