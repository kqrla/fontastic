import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search, SlidersHorizontal, Languages, Layers } from "lucide-react";
import { useState, useMemo } from "react";
import { AppShell } from "@/components/app-shell";
import { completion, useFontStore, type FontCategory } from "@/lib/font-store";

export const Route = createFileRoute("/fonts")({
  head: () => ({
    meta: [
      { title: "my fonts - fontasy" },
      { name: "description", content: "your personal library of fonts in progress." },
    
      { property: "og:title", content: "my fonts - fontasy" },
      { property: "og:description", content: "your personal library of fonts in progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FontsPage,
});

const categories: { id: "all" | FontCategory; label: string; marker: string }[] = [
  { id: "all", label: "all", marker: "marker-butter" },
  { id: "handwritten", label: "handwritten", marker: "marker-blush" },
  { id: "serif", label: "serif", marker: "marker-mint" },
  { id: "sans-serif", label: "sans", marker: "marker-lavender" },
  { id: "calligraphy", label: "calligraphy", marker: "marker-peach" },
  { id: "display", label: "display", marker: "marker-butter" },
  { id: "dingbat", label: "dingbat", marker: "marker-mint" },
  { id: "experimental", label: "experimental", marker: "marker-lavender" },
];

function FontsPage() {
  const fonts = useFontStore((s) => s.fonts);
  const createFont = useFontStore((s) => s.createFont);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<(typeof categories)[number]["id"]>("all");

  const list = useMemo(() => {
    return fonts
      .filter((f) => (cat === "all" ? true : f.category === cat))
      .filter((f) =>
        q.trim() === ""
          ? true
          : (f.name + " " + f.description + " " + f.tags.join(" "))
              .toLowerCase()
              .includes(q.toLowerCase()),
      );
  }, [fonts, q, cat]);

  return (
    <AppShell
      title="my fonts"
      subtitle="a quiet shelf of everything you are working on."
    >
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="paper-card flex items-center gap-2 px-4 py-2.5">
          <Search size={16} className="text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="search fonts, tags, descriptions"
            className="w-72 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <button className="paper-card flex items-center gap-2 px-4 py-2.5 text-sm">
          <SlidersHorizontal size={14} /> filter
        </button>
        <button
          onClick={() => createFont("untitled font", "handwritten")}
          className="blob-btn ml-auto inline-flex items-center gap-2 bg-foreground px-5 py-2.5 text-sm text-background"
        >
          <Plus size={16} /> new font
        </button>
      </div>

      <div className="mb-8 flex flex-wrap gap-2">
        {categories.map((c) => {
          const active = c.id === cat;
          return (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`rounded-full px-4 py-1.5 text-sm lowercase transition ${
                active ? `${c.marker} text-foreground` : "pencil-border-soft text-muted-foreground hover:text-foreground"
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((f) => {
          const c = completion(f);
          return (
            <Link
              key={f.id}
              to="/glyphs"
              onClick={() => useFontStore.getState().setActiveFont(f.id)}
              className="paper-card group block overflow-hidden transition hover:-translate-y-0.5"
            >
              <div className="flex h-40 items-center justify-center marker-mint">
                <span
                  className="text-5xl"
                  style={{
                    fontFamily: f.category === "handwritten" ? "var(--font-hand)" : "var(--font-serif)",
                  }}
                >
                  {f.previewSentence.split(" ").slice(0, 2).join(" ")}
                </span>
              </div>
              <div className="px-5 py-4">
                <div className="flex items-baseline justify-between">
                  <span className="font-hand text-2xl">{f.name}</span>
                  <span className="text-[11px] text-muted-foreground">v{f.version}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{f.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {f.tags.slice(0, 3).map((t) => (
                    <span key={t} className="rounded-full pencil-border-soft px-2 py-0.5 text-[11px] lowercase text-muted-foreground">{t}</span>
                  ))}
                </div>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full marker-blush" style={{ width: `${c}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{Object.keys(f.glyphs).length} glyphs . {c}% done</span>
                  <span className="flex items-center gap-2">
                    {f.multilingual && <Languages size={12} />}
                    {f.alternates > 0 && (
                      <span className="inline-flex items-center gap-1"><Layers size={12} />{f.alternates}</span>
                    )}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </AppShell>
  );
}