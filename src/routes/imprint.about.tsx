import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Camera,
  BookOpen,
  Image as ImageIcon,
  Type,
  Sparkle,
  Heart,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/imprint/about")({
  head: () => ({
    meta: [
      { title: "about imprint - fontasy" },
      {
        name: "description",
        content:
          "imprint turns any lettering into a working font. learn how it works and what you can capture.",
      },
    
      { property: "og:title", content: "about imprint - fontasy" },
      { property: "og:description", content: "imprint turns any lettering into a working font. learn how it works and what you can capture." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImprintAboutPage,
});

const sources = [
  {
    icon: Camera,
    title: "handwriting",
    body: "the most personal source. a page from your notebook, a grocery list, a letter. imprint learns the rhythm of your pen.",
  },
  {
    icon: ImageIcon,
    title: "screenshots & signs",
    body: "a font you saw on a poster, a shop sign, a vintage label. snap it and rebuild the style from scratch.",
  },
  {
    icon: BookOpen,
    title: "book pages",
    body: "old type specimens, printed paragraphs, scans from a type catalog. imprint isolates every glyph and measures the spacing.",
  },
  {
    icon: Type,
    title: "logos & lettering",
    body: "custom wordmarks, calligraphy pieces, graffiti tags. anything with consistent letterforms can become a full character set.",
  },
];

function ImprintAboutPage() {
  return (
    <div className="mx-auto max-w-[1100px] space-y-8">
      <div className="paper-card p-8 lg:p-10">
        <span className="small-caps text-muted-foreground">what is imprint</span>
        <h2 className="mt-3 font-serif-display text-4xl leading-tight">
          a camera for typography.
        </h2>
        <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-foreground/80">
          <p>
            imprint is an AI vision engine that looks at any image containing letters,
            understands the style, and turns it into a real font you can type with.
          </p>
          <p>
            it does not trace outlines blindly. it studies the slant, the weight,
            the contrast between thick and thin strokes, the spacing rhythm, and the overall
            mood. then it extracts every visible glyph, identifies what letter it is,
            and generates the missing characters to complete the set.
          </p>
          <p>
            the result is not a filtered photo. it is a living font with proper metrics,
            kerning pairs, and exportable outlines in .ttf, .otf, .woff, and .woff2.
          </p>
        </div>
        <Link
          to="/imprint"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background hover:opacity-90"
        >
          <Sparkle size={14} /> try the studio
        </Link>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {sources.map((s) => (
          <div key={s.title} className="paper-card p-6">
            <div className="marker-mint inline-grid h-10 w-10 place-items-center rounded-full">
              <s.icon size={18} strokeWidth={1.6} />
            </div>
            <h3 className="mt-3 font-hand text-2xl">{s.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
          </div>
        ))}
      </div>

      <div className="paper-card p-8">
        <h3 className="font-serif-display text-2xl">the process</h3>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["capture", "upload or photograph any sample"],
            ["preprocess", "deskew, denoise, and isolate letterforms"],
            ["extract", "find every glyph candidate in the image"],
            ["recognize", "identify each character using vision + OCR"],
            ["cluster", "group matching characters and pick the best sample"],
            ["analyze", "learn slant, weight, contrast, spacing, and mood"],
            ["reconstruct", "generate missing letters in the same style"],
            ["preview", "type live text in the recovered font"],
            ["export", "download .ttf .otf .woff .woff2"],
          ].map(([k, v], i) => (
            <li key={k} className="flex items-start gap-3">
              <span className="grid h-6 w-6 flex-none place-items-center rounded-full border border-foreground/30 text-[11px]">
                {i + 1}
              </span>
              <div>
                <div className="small-caps">{k}</div>
                <div className="text-sm text-muted-foreground">{v}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="paper-card flex flex-wrap items-center justify-between gap-4 p-8">
        <div>
          <h3 className="font-serif-display text-2xl">ready to capture a style?</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            no sketchbook required. just an image with letters.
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
