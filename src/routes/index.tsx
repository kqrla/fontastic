import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Asterisk,
  Check,
  Flower2,
  Sparkle,
  Sun,
  PenTool,
  Grid3x3,
  Wand2,
  Layers,
  Languages,
  Download,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "fontasy - a sketchbook for building fonts" },
      { name: "description", content: "draw, upload, edit and export real fonts directly in your browser. a cozy studio for collecting letters." },
      { property: "og:title", content: "fontasy - a sketchbook for building fonts" },
      { property: "og:description", content: "draw, upload, edit and export real fonts directly in your browser." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen">
      {/* nav */}
      <nav className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2">
          <Sparkle size={16} />
          <span className="font-hand text-2xl">fontasy</span>
        </Link>
        <div className="hidden items-center gap-7 md:flex">
          <Link to="/fonts" className="small-caps text-foreground/70 hover:text-foreground">studio</Link>
          <Link to="/imprint" className="small-caps text-foreground/70 hover:text-foreground">imprint</Link>
          <Link to="/templates" className="small-caps text-foreground/70 hover:text-foreground">templates</Link>
          <Link to="/inspo" className="small-caps text-foreground/70 hover:text-foreground">inspo</Link>
        </div>
        <Link
          to="/auth"
          className="rounded-full border border-foreground/70 bg-background px-4 py-1.5 small-caps"
        >
          sign in
        </Link>
      </nav>

      {/* hero */}
      <section className="relative mx-auto max-w-[1200px] px-6 pb-20 pt-10 md:pt-16">
        <Sun className="absolute left-10 top-6 hidden text-foreground/60 md:block" size={28} strokeWidth={1.4} />
        <Asterisk className="absolute right-20 top-2 hidden text-foreground/60 md:block" size={26} strokeWidth={1.4} />
        <Flower2 className="absolute -right-2 bottom-6 hidden text-foreground/60 md:block" size={36} strokeWidth={1.2} />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="pill-row small-caps inline-block" style={{ background: "color-mix(in oklch, var(--mint) 55%, var(--paper))", borderColor: "transparent" }}>
            a sketchbook for building fonts
          </span>
          <h1 className="mt-6 font-serif-display text-5xl leading-[1.05] md:text-7xl">
            draw a letter,
            <br />
            <span className="marker-swipe font-hand">grow a font</span>.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            fontasy is the cozy browser studio for drawing, tracing, and shipping
            real .ttf, .otf, .woff and .woff2 files. one quiet letter at a time.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/fonts"
              className="blob-btn inline-flex items-center gap-2 bg-foreground px-6 py-3 text-sm text-background"
            >
              open the studio <ArrowRight size={14} />
            </Link>
            <Link
              to="/imprint"
              className="blob-btn inline-flex items-center gap-2 border border-foreground/40 bg-background px-6 py-3 text-sm"
            >
              <Wand2 size={14} /> try imprint
            </Link>
          </div>
          <p className="mt-6 small-caps text-foreground/60">no install . no math degree . just letters</p>
        </motion.div>

        {/* hero card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="mx-auto mt-14 grid max-w-4xl grid-cols-1 gap-5 md:grid-cols-3"
        >
          {[
            { k: "Aa", c: "var(--blush)" },
            { k: "fg", c: "var(--mint)" },
            { k: "&?", c: "var(--butter)" },
          ].map((s) => (
            <div key={s.k} className="paper-card grid aspect-[5/4] place-items-center" style={{ background: `color-mix(in oklch, ${s.c} 35%, var(--paper))` }}>
              <span className="font-hand text-[110px] leading-none">{s.k}</span>
            </div>
          ))}
        </motion.div>
      </section>

      {/* features */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <span className="small-caps text-foreground/60">the studio</span>
          <h2 className="mt-2 font-serif-display text-3xl md:text-4xl">
            everything you need to grow a typeface
          </h2>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            { Icon: PenTool, title: "glyph editor", body: "draw with pen, eraser, or drag vector nodes. import a photo to trace.", bg: "var(--blush)" },
            { Icon: Wand2, title: "imprint", body: "upload a notebook page and extract a whole font from your handwriting.", bg: "var(--mint)" },
            { Icon: Grid3x3, title: "inventory", body: "see every glyph at a glance. spot what's missing in a heartbeat.", bg: "var(--butter)" },
            { Icon: Layers, title: "families & styles", body: "regular, italic, bold, weight axes. one family, many moods.", bg: "var(--peach)" },
            { Icon: Languages, title: "multilingual", body: "latin, cyrillic, greek, accents. ship type that travels.", bg: "var(--lavender)" },
            { Icon: Download, title: "export anywhere", body: ".ttf .otf .woff .woff2 in a single click. no command line.", bg: "var(--mint)" },
          ].map(({ Icon, title, body, bg }) => (
            <motion.div
              key={title}
              whileHover={{ y: -3 }}
              className="paper-card p-6"
            >
              <div
                className="grid h-11 w-11 place-items-center rounded-2xl"
                style={{ background: `color-mix(in oklch, ${bg} 60%, var(--paper))` }}
              >
                <Icon size={18} strokeWidth={1.5} />
              </div>
              <h3 className="mt-4 font-serif-display text-2xl">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* imprint highlight */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="paper-card grid gap-8 p-8 md:grid-cols-2 md:p-12" style={{ background: "color-mix(in oklch, var(--lavender) 35%, var(--paper))" }}>
          <div>
            <span className="small-caps text-foreground/60">new . powered by ai</span>
            <h2 className="mt-2 font-serif-display text-4xl">imprint a font from a page you already wrote</h2>
            <p className="mt-3 text-muted-foreground">
              upload a notebook scan, a journal entry, or an ipad screenshot. fontasy hunts down every glyph, clusters them into characters, learns your style, and reconstructs the letters you didn't write.
            </p>
            <ul className="mt-5 space-y-2 text-sm">
              {[
                "automatic glyph extraction",
                "handwriting dna analysis",
                "missing-character reconstruction",
                "live preview as you type",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check size={14} /> {t}
                </li>
              ))}
            </ul>
            <Link
              to="/imprint"
              className="blob-btn mt-6 inline-flex items-center gap-2 bg-foreground px-5 py-2.5 text-sm text-background"
            >
              extract a font <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {"abcdefghijklmnopqrstuvwxyz".split("").map((c, i) => (
              <div
                key={c}
                className="grid aspect-square place-items-center rounded-xl font-hand text-2xl"
                style={{
                  background: i % 4 === 0
                    ? "color-mix(in oklch, var(--mint) 60%, var(--paper))"
                    : i % 4 === 1
                    ? "color-mix(in oklch, var(--butter) 55%, var(--paper))"
                    : i % 4 === 2
                    ? "color-mix(in oklch, var(--blush) 55%, var(--paper))"
                    : "color-mix(in oklch, var(--paper-deep) 70%, var(--paper))",
                }}
              >
                {c}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="mx-auto max-w-[1200px] px-6 pb-24 pt-8">
        <div className="paper-card mx-auto max-w-3xl p-10 text-center" style={{ background: "color-mix(in oklch, var(--butter) 45%, var(--paper))" }}>
          <h3 className="font-serif-display text-3xl md:text-4xl">
            now you can, with <span className="font-hand text-4xl md:text-5xl">fontasy</span>
          </h3>
          <p className="mt-3 text-muted-foreground">made slowly . on paper . in your browser</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/fonts" className="blob-btn inline-flex items-center gap-2 bg-foreground px-6 py-3 text-sm text-background">
              start a font, no account <ArrowRight size={14} />
            </Link>
            <Link to="/fonts" className="blob-btn inline-flex items-center gap-2 border border-foreground/40 bg-background px-6 py-3 text-sm">
              browse the studio
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
