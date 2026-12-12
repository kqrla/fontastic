import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ScanEye,
  BrainCircuit,
  Shapes,
  Wand2,
  Type,
  Download,
  FlaskConical,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/imprint/features")({
  head: () => ({
    meta: [
      { title: "imprint features - fontasy" },
      {
        name: "description",
        content:
          "every capability of the imprint engine. vision extraction, style analysis, glyph reconstruction, and multi-format export.",
      },
    
      { property: "og:title", content: "imprint features - fontasy" },
      { property: "og:description", content: "every capability of the imprint engine. vision extraction, style analysis, glyph reconstruction, and multi-format export." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImprintFeaturesPage,
});

const features = [
  {
    icon: ScanEye,
    marker: "marker-mint",
    title: "vision extraction",
    body: "upload any image and imprint isolates every letterform automatically. it handles noise, rotation, and uneven lighting.",
    chips: ["auto-crop", "denoise", "deskew"],
  },
  {
    icon: BrainCircuit,
    marker: "marker-lavender",
    title: "style dna",
    body: "imprint does not just copy pixels. it learns the underlying style: slant angle, stroke weight, contrast ratio, spacing rhythm, and emotional mood.",
    chips: ["slant", "weight", "mood"],
  },
  {
    icon: Shapes,
    marker: "marker-peach",
    title: "glyph clustering",
    body: "every extracted candidate is grouped by character. imprint picks the cleanest sample and uses the rest for confidence scoring.",
    chips: ["clustering", "confidence", "quality rank"],
  },
  {
    icon: Wand2,
    marker: "marker-blush",
    title: "missing letter generation",
    body: "only see half the alphabet? imprint generates the rest in the exact same style, preserving stroke terminals, contrast, and spacing.",
    chips: ["a-z", "0-9", "punctuation"],
  },
  {
    icon: Type,
    marker: "marker-butter",
    title: "live type preview",
    body: "type real sentences in the recovered font before you export. spacing and metrics update as the engine refines its understanding.",
    chips: ["real text", "metrics", "kerning"],
  },
  {
    icon: Download,
    marker: "marker-mint",
    title: "multi-format export",
    body: "ship to .ttf, .otf, .woff, and .woff2. install locally, embed on your site, or share the file with collaborators.",
    chips: [".ttf", ".otf", ".woff2"],
  },
  {
    icon: FlaskConical,
    marker: "marker-lavender",
    title: "character inspector",
    body: "inspect any glyph in detail. see sample count, extraction confidence, and per-character notes from the engine.",
    chips: ["per-glyph", "confidence", "notes"],
  },
];

function ImprintFeaturesPage() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-8">
      <div className="paper-card p-8">
        <span className="small-caps text-muted-foreground">capabilities</span>
        <h2 className="mt-2 font-serif-display text-4xl leading-tight">
          everything imprint can do
        </h2>
        <p className="mt-3 max-w-2xl text-[15px] text-foreground/80">
          imprint is not a filter. it is a font construction pipeline that reads
          lettering, understands style, and builds a complete typeface.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="paper-card flex flex-col p-6">
            <div className={`${f.marker} inline-grid h-11 w-11 place-items-center rounded-full`}>
              <f.icon size={18} strokeWidth={1.6} />
            </div>
            <h3 className="mt-4 font-hand text-3xl">{f.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            <div className="mt-auto pt-4 flex flex-wrap gap-1.5">
              {f.chips.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] lowercase"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="paper-card p-8">
        <h3 className="font-serif-display text-2xl">supported sources</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            "handwriting samples",
            "printed book pages",
            "screenshots & photos",
            "logos & wordmarks",
            "posters & signage",
            "calligraphy sheets",
            "vintage type scans",
            "graffiti & street art",
          ].map((s) => (
            <div
              key={s}
              className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 text-sm"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-foreground/40" />
              {s}
            </div>
          ))}
        </div>
      </div>

      <div className="paper-card flex flex-wrap items-center justify-between gap-4 p-8">
        <div>
          <h3 className="font-serif-display text-2xl">want to try it?</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            grab an image with letters and watch imprint work.
          </p>
        </div>
        <Link
          to="/imprint"
          className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background hover:opacity-90"
        >
          open studio <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
