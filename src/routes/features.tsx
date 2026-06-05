import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Pencil, Upload, Type, Download, Layers, Languages,
  Grid3x3, Sparkles, BookOpen, ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: "features - fontasy" },
      { name: "description", content: "draw glyphs, import handwriting, edit vectors, export .ttf/.otf, manage families and languages." },
      { property: "og:title", content: "everything inside fontasy" },
      { property: "og:description", content: "the full toolkit for making a font, in one cozy tab." },
    ],
  }),
  component: FeaturesPage,
});

const pillars = [
  {
    icon: Pencil, marker: "marker-blush",
    title: "glyph editor",
    body: "pressure-aware drawing canvas with onion-skinned baseline guides, bezier nodes, and live metrics.",
    chips: ["pen tool", "vector nodes", "guides"],
  },
  {
    icon: Upload, marker: "marker-peach",
    title: "imprint",
    body: "snap a photo of your handwriting. our AI extracts each character, traces vectors, and drops them into the editor.",
    chips: ["AI vision", "vectorize", "auto-fill"],
  },
  {
    icon: Type, marker: "marker-mint",
    title: "live preview",
    body: "type sentences with your half-built font as you go. spacing and kerning update instantly.",
    chips: ["real text", "kerning", "metrics"],
  },
  {
    icon: Download, marker: "marker-butter",
    title: "export anywhere",
    body: "ship to .ttf, .otf, .woff and .woff2. install on your machine, ship to your site, share with friends.",
    chips: [".ttf", ".otf", ".woff2"],
  },
  {
    icon: Layers, marker: "marker-lavender",
    title: "families & styles",
    body: "regular, italic, bold, hand-drawn alternate. fontasy keeps siblings in sync without losing personality.",
    chips: ["weights", "italics", "alternates"],
  },
  {
    icon: Languages, marker: "marker-blush",
    title: "multilingual",
    body: "latin extended, cyrillic, greek, vietnamese diacritics. design once, ship for everyone.",
    chips: ["latin", "cyrillic", "diacritics"],
  },
  {
    icon: Grid3x3, marker: "marker-mint",
    title: "kerning lab",
    body: "tune awkward pairs in a focused workbench with live before/after.",
    chips: ["pairs", "auto-suggest"],
  },
  {
    icon: Sparkles, marker: "marker-peach",
    title: "contextual alternates",
    body: "make your font feel handwritten. randomize swashes, beginning/end-of-word forms, ligatures.",
    chips: ["calt", "liga", "swashes"],
  },
  {
    icon: BookOpen, marker: "marker-butter",
    title: "inspo board",
    body: "a kanban for in-progress moods. pin scraps, sketches, references and half-finished children.",
    chips: ["mood", "kanban"],
  },
];

function FeaturesPage() {
  return (
    <AppShell title="features" subtitle="every tool in the sketchbook, side by side.">
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {pillars.map((p) => (
          <div key={p.title} className="paper-card flex flex-col p-6">
            <div className={`${p.marker} inline-grid h-11 w-11 place-items-center rounded-full`}>
              <p.icon size={18} strokeWidth={1.6} />
            </div>
            <h3 className="font-hand mt-4 text-3xl">{p.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {p.chips.map((c) => (
                <span key={c} className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] lowercase">
                  {c}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="paper-card mt-8 flex flex-wrap items-center justify-between gap-4 p-8">
        <div>
          <h3 className="font-serif-display text-2xl">ready to draw your first letter?</h3>
          <p className="mt-1 text-sm text-muted-foreground">no install. starts blank. ends as a real font.</p>
        </div>
        <Link
          to="/auth"
          className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background hover:opacity-90"
        >
          open studio <ArrowRight size={14} />
        </Link>
      </div>
    </AppShell>
  );
}