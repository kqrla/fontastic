import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Languages, Download, Wand2, PenTool, Grid3x3 } from "lucide-react";
import heroDoodles from "@/assets/hero-doodles.jpg";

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
      <nav className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-6">
        <Link to="/" className="font-hand text-3xl">fontasy</Link>
        <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a href="#how" className="hover:text-foreground">how it works</a>
          <a href="#showcase" className="hover:text-foreground">examples</a>
          <a href="#langs" className="hover:text-foreground">languages</a>
          <a href="#export" className="hover:text-foreground">export</a>
        </div>
        <Link to="/fonts" className="paper-card px-4 py-2 text-sm">open studio</Link>
      </nav>

      {/* hero */}
      <section className="relative mx-auto max-w-[1200px] px-6 pt-10 pb-24">
        <div className="grid items-center gap-12 md:grid-cols-[1.1fr_0.9fr]">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 rounded-full pencil-border-soft px-3 py-1 text-xs text-muted-foreground"
            >
              <Sparkles size={12} /> a quiet studio for type
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.05 }}
              className="mt-6 font-serif-display text-[64px] leading-[1.02] tracking-tight md:text-[88px]"
            >
              create fonts from
              <br />
              <span className="font-hand text-[80px] md:text-[110px]">your handwriting</span>
            </motion.h1>
            <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-muted-foreground">
              draw, upload, edit and export real .ttf and .woff files directly in your browser. fontasy feels like a sketchbook for collecting letters.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/fonts"
                className="blob-btn inline-flex items-center gap-2 bg-foreground px-6 py-3 text-background"
              >
                create a font <ArrowRight size={16} />
              </Link>
              <Link
                to="/glyphs"
                className="blob-btn inline-flex items-center gap-2 pencil-border px-6 py-3"
              >
                try the demo
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-2 text-xs text-muted-foreground">
              {["handwritten", "serif", "sans", "calligraphy", "display", "dingbat", "multilingual"].map((t) => (
                <span key={t} className="rounded-full pencil-border-soft px-3 py-1 lowercase">{t}</span>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96, rotate: -1 }}
            animate={{ opacity: 1, scale: 1, rotate: -2 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="paper-card overflow-hidden"
          >
            <img src={heroDoodles} alt="hand drawn letters scattered on cream paper" width={1536} height={1024} className="h-full w-full object-cover" />
            <div className="flex items-center justify-between px-5 py-4">
              <div className="font-hand text-2xl">margin scribble</div>
              <div className="text-xs text-muted-foreground">v0.1 . 62 glyphs</div>
            </div>
          </motion.div>
        </div>

        {/* morph preview strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="paper-card mt-16 grid items-center gap-4 px-6 py-5 md:grid-cols-3"
        >
          <div className="font-hand text-3xl">a quick brown fox</div>
          <div className="text-center text-muted-foreground">becomes</div>
          <div className="font-serif-display text-3xl text-right">a quick brown fox</div>
        </motion.div>
      </section>

      {/* how */}
      <section id="how" className="mx-auto max-w-[1200px] px-6 py-20">
        <h2 className="font-serif-display text-4xl md:text-5xl">how it works</h2>
        <p className="mt-2 max-w-xl text-muted-foreground">four small steps from a doodle in the margin to a real font file you can install.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-4">
          {[
            { i: PenTool, t: "draw a letter", d: "sketch by hand or upload a sheet. one glyph at a time is fine." },
            { i: Grid3x3, t: "fill your grid", d: "watch your alphabet collect itself inside a soft glyph inventory." },
            { i: Wand2, t: "add alternates", d: "make the same letter feel different in different contexts." },
            { i: Download, t: "export & install", d: "download .ttf, .otf, .woff or .woff2 instantly." },
          ].map((s, idx) => (
            <div key={s.t} className="paper-card p-5">
              <div className="grid h-10 w-10 place-items-center rounded-2xl marker-blush">
                <s.i size={18} strokeWidth={1.6} />
              </div>
              <div className="mt-4 text-xs text-muted-foreground">step {idx + 1}</div>
              <div className="font-hand text-2xl">{s.t}</div>
              <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* showcase */}
      <section id="showcase" className="mx-auto max-w-[1200px] px-6 py-20">
        <h2 className="font-serif-display text-4xl md:text-5xl">fonts made here</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            { name: "notebook serif", tag: "serif . editorial", marker: "marker-mint", sample: "the quiet pages" , font: "var(--font-serif)"},
            { name: "margin scribble", tag: "handwritten . notes", marker: "marker-blush", sample: "small thoughts", font: "var(--font-hand)" },
            { name: "bloom display", tag: "display . posters", marker: "marker-lavender", sample: "everything blooms", font: "var(--font-serif)" },
          ].map((f) => (
            <div key={f.name} className="paper-card overflow-hidden">
              <div className={`flex h-44 items-center justify-center ${f.marker}`}>
                <span className="text-4xl" style={{ fontFamily: f.font }}>{f.sample}</span>
              </div>
              <div className="px-5 py-4">
                <div className="font-hand text-2xl">{f.name}</div>
                <div className="text-xs text-muted-foreground">{f.tag}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* languages */}
      <section id="langs" className="mx-auto max-w-[1200px] px-6 py-20">
        <div className="grid gap-12 md:grid-cols-2">
          <div>
            <h2 className="font-serif-display text-4xl md:text-5xl">multilingual, gently</h2>
            <p className="mt-3 max-w-md text-muted-foreground">
              add script packs the way you would tuck stickers into a planner. latin, greek, cyrillic, arabic, devanagari, kana, hangul, hebrew, thai.
            </p>
            <Link to="/languages" className="mt-6 inline-flex items-center gap-2 text-sm">
              <Languages size={16} /> browse script packs
            </Link>
          </div>
          <div className="paper-card grid grid-cols-3 gap-4 p-6 text-center">
            {[
              { s: "A", l: "latin" },
              { s: "α", l: "greek" },
              { s: "Я", l: "cyrillic" },
              { s: "ع", l: "arabic" },
              { s: "अ", l: "devanagari" },
              { s: "あ", l: "kana" },
              { s: "한", l: "hangul" },
              { s: "א", l: "hebrew" },
              { s: "ก", l: "thai" },
            ].map((g) => (
              <div key={g.l} className="pencil-border-soft py-4">
                <div className="text-3xl font-serif-display">{g.s}</div>
                <div className="text-[11px] text-muted-foreground">{g.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* alternates */}
      <section className="mx-auto max-w-[1200px] px-6 py-20">
        <h2 className="font-serif-display text-4xl md:text-5xl">contextual alternates</h2>
        <p className="mt-2 max-w-xl text-muted-foreground">teach a letter to behave differently depending on its neighbours. the same a becomes seven moods.</p>
        <div className="paper-card mt-8 flex flex-wrap items-end justify-center gap-6 px-8 py-10">
          {["a", "a", "a", "a", "a", "a", "a"].map((ch, i) => (
            <motion.span
              key={i}
              initial={{ y: 6, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="font-hand"
              style={{ fontSize: 64 + (i % 3) * 12, transform: `rotate(${(i - 3) * 2}deg)`, color: i % 2 === 0 ? "var(--ink)" : "var(--pencil)" }}
            >
              {ch}
            </motion.span>
          ))}
        </div>
      </section>

      {/* export cta */}
      <section id="export" className="mx-auto max-w-[1200px] px-6 py-20">
        <div className="paper-card flex flex-col items-start gap-6 p-10 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-serif-display text-4xl">export anywhere</h2>
            <p className="mt-2 text-muted-foreground">.ttf . .otf . .woff . .woff2 . css embed</p>
          </div>
          <Link to="/fonts" className="blob-btn inline-flex items-center gap-2 bg-foreground px-6 py-3 text-background">
            open the studio <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="mx-auto max-w-[1200px] border-t border-dashed border-border px-6 py-10 text-sm text-muted-foreground">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="font-hand text-2xl text-foreground">fontasy</div>
          <div>made slowly, on paper.</div>
        </div>
      </footer>
    </div>
  );
}
