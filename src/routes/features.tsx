import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Pencil, Upload, Type, Download, Layers, Languages,
  Grid3x3, Sparkles, BookOpen, ArrowRight, Shapes, Asterisk, SlidersHorizontal,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: "features - fontasy" },
      { name: "description", content: "draw glyphs, import handwriting, edit vectors, export .ttf/.otf, manage families and languages." },
      { property: "og:title", content: "everything inside fontasy" },
      { property: "og:description", content: "the full toolkit for making a font, in one cozy tab." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
    body: "bring lettering from a page, sign, logo, or screenshot. explore its detected characters and visual style.",
    chips: ["ai vision", "lettering", "character inventory"],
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
    icon: Shapes, marker: "marker-mint",
    title: "dingbat / webding / wingding",
    body: "make pictograms, ornaments, and webding- or wingding-style collections part of your typeface. create your own symbol artwork rather than copying proprietary font designs.",
    chips: ["dingbats", "webding", "wingding"],
  },
  {
    icon: SlidersHorizontal, marker: "marker-peach",
    title: "variable fonts",
    body: "build masters that share one skeleton, then ship a single variable file with weight, width, and slant axes.",
    chips: ["wght", "wdth", "slnt"],
  },
  {
    icon: Asterisk, marker: "marker-lavender",
    title: "unicode symbols",
    body: "organize arrows, currency, mathematical marks, and other symbols with unicode character mappings, alongside your letters.",
    chips: ["unicode", "arrows", "currency", "math"],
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
    <AppShell title="everything we need" subtitle="the fontasy toolkit, from your first letter to your own symbol collection.">
      <div className="grid border-l border-t border-primary/40 md:grid-cols-2 lg:grid-cols-3">
        {pillars.map((pillar, index) => (
          <div key={pillar.title} className="flex flex-col border-b border-r border-primary/40 p-6">
            <div className="flex items-center justify-between">
              <span className="document-label">{String(index + 1).padStart(2, "0")} / studio tool</span>
              <pillar.icon size={20} strokeWidth={1.6} className="text-primary" />
            </div>
            <h2 className="mt-5 font-serif text-2xl">{pillar.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{pillar.body}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {pillar.chips.map((chip) => (
                <span key={chip} className="border-b border-primary/30 px-1 py-0.5 text-[11px]">
                  {chip}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-primary/40 bg-mint/20 p-6">
        <div>
          <h3 className="font-serif-display text-2xl">ready to draw your first letter?</h3>
          <p className="mt-1 text-sm text-muted-foreground">no install. starts blank. ends as a real font.</p>
        </div>
        <Button asChild><Link to="/fonts">open studio <ArrowRight size={14} /></Link></Button>
      </div>
    </AppShell>
  );
}