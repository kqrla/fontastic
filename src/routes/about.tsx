import { createFileRoute, Link } from "@tanstack/react-router";
import { Sparkle, Heart, Feather, Coffee } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "about - fontasy" },
      { name: "description", content: "fontasy is a cozy browser studio for drawing, editing and exporting your own fonts." },
      { property: "og:title", content: "about fontasy" },
      { property: "og:description", content: "a sketchbook for typography. made for the curious." },
    
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

const values = [
  { icon: Feather, title: "playful first", body: "type design is intimidating. we hide the math behind a friendly canvas so you can just draw." },
  { icon: Heart, title: "yours forever", body: "every glyph you make is exportable to real .ttf / .otf files you can install anywhere." },
  { icon: Coffee, title: "slow software", body: "no infinite scroll, no streaks. a quiet sketchbook that waits for you to come back." },
];

function AboutPage() {
  return (
    <AppShell title="about" subtitle="a tiny studio for people who love letters.">
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="paper-card p-8">
          <span className="small-caps text-muted-foreground">our story</span>
          <h2 className="font-serif-display mt-3 text-4xl leading-tight">
            we started fontasy because the world had enough sans serifs.
          </h2>
          <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-foreground/80">
            <p>
              fontasy is for the doodler in the margins, the calligrapher with a stack of practice sheets,
              the logo designer who wants one perfect glyph. it is figma for fonts, procreate for typography,
              and your old sketchbook all in one tab.
            </p>
            <p>
              every feature is built around a simple loop: draw a letter, see it become a font, type with it.
              no installs, no terminal, no FontLab lessons.
            </p>
            <p>
              we are a small team based nowhere in particular, working in pastel rooms with good coffee
              and questionable handwriting.
            </p>
          </div>
          <Link
            to="/auth"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background hover:opacity-90"
          >
            <Sparkle size={14} /> start sketching
          </Link>
        </div>

        <div className="flex flex-col gap-5">
          {values.map((v) => (
            <div key={v.title} className="paper-card p-6">
              <div className="marker-blush inline-grid h-10 w-10 place-items-center rounded-full">
                <v.icon size={18} strokeWidth={1.6} />
              </div>
              <h3 className="font-hand mt-3 text-2xl">{v.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{v.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="paper-card mt-8 p-8">
        <h3 className="font-serif-display text-2xl">made with</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          {["opentype.js", "react", "tanstack", "canvas api", "fontkit", "the color pink"].map((t) => (
            <span key={t} className="rounded-full border border-border bg-card px-3 py-1 text-xs lowercase">
              {t}
            </span>
          ))}
        </div>
      </div>
    </AppShell>
  );
}