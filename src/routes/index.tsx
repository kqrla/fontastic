import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Asterisk,
  Check,
  Flower2,
  Sparkle,
  Sparkles,
  Sun,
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
    <div
      className="relative min-h-screen px-4 py-6 md:px-10 md:py-8"
      style={{
        background: "color-mix(in oklch, var(--blush) 60%, var(--paper))",
        backgroundImage: "none",
      }}
    >
      {/* vertical edge labels */}
      <div className="pointer-events-none absolute inset-y-0 left-3 hidden flex-col justify-between py-10 md:flex">
        <span className="vertical-rl text-[11px] tracking-[0.4em] text-foreground/70 lowercase">
          fontasy — studio
        </span>
        <span className="vertical-rl text-[11px] tracking-[0.4em] text-foreground/70 lowercase">
          fontasy — studio
        </span>
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-3 hidden flex-col justify-between py-10 md:flex">
        <span className="vertical-rl rotate-180 text-[11px] tracking-[0.4em] text-foreground/70 lowercase">
          fontasy — studio
        </span>
        <span className="vertical-rl rotate-180 text-[11px] tracking-[0.4em] text-foreground/70 lowercase">
          fontasy — studio
        </span>
      </div>

      <div className="mx-auto max-w-[1080px] overflow-hidden rounded-[28px] bg-background shadow-[0_30px_80px_-40px_oklch(0.32_0.012_60/0.25)]">
        {/* nav */}
        <nav
          className="flex items-center justify-between px-6 py-4"
          style={{ background: "color-mix(in oklch, var(--lavender) 25%, var(--paper))" }}
        >
          <Link to="/" className="flex items-center gap-2">
            <Sparkle size={16} className="text-foreground" />
            <span className="small-caps font-medium">fontasy studio</span>
          </Link>
          <div className="hidden items-center gap-7 md:flex">
            {["studio", "fonts", "glyphs", "templates", "library"].map((l, i) => {
              const href = ["/fonts", "/fonts", "/glyphs", "/templates", "/inspo"][i];
              return (
                <Link key={l} to={href} className="small-caps text-foreground/70 hover:text-foreground">
                  {l}
                </Link>
              );
            })}
          </div>
          <Link
            to="/fonts"
            className="rounded-full border border-foreground/80 bg-background px-4 py-1.5 small-caps"
          >
            login
          </Link>
        </nav>

        {/* hero: green-yellow with cloud headline */}
        <section
          className="relative px-6 py-20 md:px-16 md:py-24"
          style={{ background: "color-mix(in oklch, var(--butter) 55%, var(--mint) 45%)" }}
        >
          <Doodle className="absolute left-10 top-12 text-foreground/80" size={28}>
            <Sun strokeWidth={1.4} />
          </Doodle>
          <Doodle className="absolute right-16 top-16 text-foreground/80" size={26}>
            <Asterisk strokeWidth={1.4} />
          </Doodle>
          <Doodle className="absolute left-16 bottom-10 text-foreground/80" size={32}>
            <Flower2 strokeWidth={1.2} />
          </Doodle>
          <Squiggle className="absolute right-24 bottom-10 hidden md:block" />

          <div className="mx-auto max-w-2xl">
            {/* cloud-shape headline card */}
            <div className="relative mx-auto px-10 py-10 text-center">
              <CloudShape className="absolute inset-0 -z-10 h-full w-full text-background" />
              <h1 className="font-serif-display text-[34px] leading-[1.15] tracking-tight md:text-[44px]">
                draw, edit, and ship real fonts from{" "}
                <span
                  className="relative inline-block"
                  style={{
                    background: "color-mix(in oklch, var(--blush) 80%, transparent)",
                    padding: "0 6px",
                    borderRadius: 6,
                  }}
                >
                  your handwriting
                </span>{" "}
                in a quiet sketchbook studio.
              </h1>
            </div>
          </div>

          {/* introducing card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mx-auto mt-12 max-w-2xl rounded-[28px] border border-foreground/15 bg-background px-10 py-10 text-center shadow-sm"
          >
            <div className="small-caps text-foreground/60">introducing</div>
            <div className="relative mt-3">
              <h2 className="font-serif-display text-[54px] leading-none md:text-[72px]">
                fontasy
                <Asterisk
                  className="absolute -right-2 top-2 text-[color:var(--peach)]"
                  size={22}
                  strokeWidth={1.5}
                />
              </h2>
            </div>
            <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground">
              a browser-native studio for drawing, tracing, and shipping .ttf,
              .otf, .woff and .woff2 files. one quiet letter at a time.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/fonts"
                className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2 text-sm text-background"
              >
                open the studio <ArrowRight size={14} />
              </Link>
              <Link
                to="/editor"
                className="inline-flex items-center gap-2 rounded-full border border-foreground/40 px-5 py-2 text-sm"
              >
                try the editor
              </Link>
            </div>
          </motion.div>

          {/* badge + crescent doodles */}
          <div className="relative mx-auto mt-12 flex max-w-2xl items-center justify-center gap-8">
            <StampBadge />
            <Crescent />
          </div>
        </section>

        {/* sound familiar */}
        <section className="relative bg-background px-6 py-20 md:px-16">
          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <span
              className="pill-row small-caps"
              style={{
                background: "color-mix(in oklch, var(--blush) 50%, var(--paper))",
                borderColor: "transparent",
              }}
            >
              does this sound familiar?
            </span>
          </div>
          <div className="mx-auto mt-8 grid max-w-3xl gap-4 md:grid-cols-2">
            {[
              { t: "your handwriting only lives in notebooks", bg: "var(--peach)" },
              { t: "every font tool feels like a spreadsheet", bg: "var(--butter)" },
              { t: "exporting a .ttf takes a phd in vector math", bg: "var(--butter)" },
              { t: "you wish letters could feel a little more you", bg: "var(--peach)" },
            ].map((row) => (
              <div
                key={row.t}
                className="rounded-full px-6 py-4 text-center text-sm"
                style={{ background: `color-mix(in oklch, ${row.bg} 55%, var(--paper))` }}
              >
                {row.t}
              </div>
            ))}
          </div>
        </section>

        {/* what if you could - mint wave */}
        <section className="relative">
          <WaveTop />
          <div
            className="relative px-6 pb-24 pt-16 md:px-16"
            style={{ background: "color-mix(in oklch, var(--mint) 60%, var(--paper))" }}
          >
            <Doodle className="absolute left-20 top-10 text-foreground/70" size={26}>
              <Asterisk strokeWidth={1.4} />
            </Doodle>
            <Doodle className="absolute right-24 top-16 text-foreground/70" size={22}>
              <Sparkle strokeWidth={1.4} />
            </Doodle>
            <div className="mx-auto max-w-3xl rounded-[28px] border border-foreground/15 bg-background p-10">
              <span
                className="inline-block rounded-full px-4 py-1 small-caps"
                style={{
                  background: "color-mix(in oklch, var(--lavender) 35%, var(--paper))",
                }}
              >
                what if you could…
              </span>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {[
                  "draw a single glyph and have a real font fill itself in",
                  "trace a printed worksheet with a phone camera",
                  "edit auto-traced vectors with draggable nodes",
                  "ship multilingual families without leaving the browser",
                  "give every letter four moods that change in context",
                  "export .ttf, .otf, .woff and .woff2 in one click",
                ].map((line) => (
                  <div key={line} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 grid h-5 w-5 place-items-center rounded-full border border-foreground/60">
                      <Check size={12} strokeWidth={2} />
                    </span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* closing */}
            <div className="mx-auto mt-14 max-w-3xl text-center">
              <h3 className="font-serif-display text-3xl md:text-4xl">
                now you can, with{" "}
                <span className="font-hand text-4xl md:text-5xl">fontasy</span>
                <Asterisk
                  size={18}
                  className="ml-1 inline text-[color:var(--blush)]"
                  strokeWidth={1.5}
                />
              </h3>
              <div className="mt-6 flex justify-center">
                <Link
                  to="/fonts"
                  className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm text-background"
                >
                  open the studio <ArrowRight size={14} />
                </Link>
              </div>
              <p className="mt-6 small-caps text-foreground/60">
                made slowly . on paper . in your browser
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ============== doodle helpers ============== */

function Doodle({
  children,
  className,
  size = 24,
}: {
  children: React.ReactNode;
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={className}
      style={{ display: "inline-block", width: size, height: size }}
    >
      <span style={{ display: "block", width: size, height: size }}>
        {/* clone with size */}
        {/* @ts-expect-error -- pass through lucide */}
        {(() => null)()}
      </span>
      <span className="block" style={{ marginTop: -size }}>
        <span style={{ display: "inline-block" }}>
          {/* render the original icon at chosen size */}
        </span>
      </span>
      <span style={{ display: "block" }}>
        <span style={{ display: "inline-flex" }}>
          <span style={{ width: size, height: size }}>{children}</span>
        </span>
      </span>
    </span>
  );
}

function CloudShape({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 300" className={className} preserveAspectRatio="none">
      <path
        d="M80 150 C 80 90, 150 60, 200 80 C 220 30, 320 30, 350 75 C 400 50, 480 70, 490 130 C 560 140, 560 220, 490 230 C 480 280, 380 285, 340 250 C 290 290, 200 285, 180 240 C 110 245, 60 210, 80 150 Z"
        fill="currentColor"
        stroke="oklch(0.32 0.012 60 / 0.35)"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function Squiggle({ className }: { className?: string }) {
  return (
    <svg width="46" height="80" viewBox="0 0 46 80" className={className} fill="none">
      <path
        d="M23 4 C 38 18, 8 28, 23 42 C 38 56, 8 64, 23 76"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="text-foreground/70"
      />
    </svg>
  );
}

function StampBadge() {
  return (
    <div className="relative grid h-16 w-16 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <defs>
          <path id="stamp" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
        </defs>
        <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeDasharray="2 3" className="text-foreground/60" />
        <text fontSize="9" fill="currentColor" className="text-foreground/80">
          <textPath href="#stamp" startOffset="0">handcrafted · in browser · since now ·</textPath>
        </text>
      </svg>
      <Flower2 size={20} strokeWidth={1.4} />
    </div>
  );
}

function Crescent() {
  return (
    <svg width="60" height="36" viewBox="0 0 60 36" fill="none">
      <path
        d="M4 24 C 12 4, 48 4, 56 24"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="text-foreground/80"
      />
    </svg>
  );
}

function WaveTop() {
  return (
    <svg
      viewBox="0 0 1200 60"
      preserveAspectRatio="none"
      className="block h-10 w-full"
      style={{ color: "color-mix(in oklch, var(--mint) 60%, var(--paper))" }}
    >
      <path
        d="M0,40 C 100,10 200,60 300,30 C 400,0 500,50 600,30 C 700,10 800,60 900,30 C 1000,0 1100,50 1200,30 L 1200,60 L 0,60 Z"
        fill="currentColor"
      />
    </svg>
  );
}
