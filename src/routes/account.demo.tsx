import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Pencil, Download, Sparkles, ArrowRight, Type, Layers, Eye } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFontStore, completion } from "@/lib/font-store";

export const Route = createFileRoute("/account/demo")({
  head: () => ({
    meta: [
      { title: "account demo - fontasy" },
      { name: "description", content: "tour the full fontasy account experience without signing up." },
    
      { property: "og:title", content: "account demo - fontasy" },
      { property: "og:description", content: "tour the full fontasy account experience without signing up." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountDemoPage,
});

function AccountDemoPage() {
  const fonts = useFontStore((s) => s.fonts);
  const totalGlyphs = fonts.reduce((sum, f) => sum + Object.keys(f.glyphs ?? {}).length, 0);
  const inProgress = fonts.filter((f) => completion(f) < 100).length;
  const recent = [...fonts].slice(0, 4);

  const stats = [
    { label: "fonts", value: fonts.length, marker: "marker-blush", icon: Type },
    { label: "glyphs drawn", value: totalGlyphs, marker: "marker-mint", icon: Pencil },
    { label: "in progress", value: inProgress, marker: "marker-peach", icon: Layers },
    { label: "exported", value: 2, marker: "marker-butter", icon: Download },
  ];

  const tour = [
    { to: "/fonts", label: "fonts library", body: "browse, duplicate, organize every typeface.", icon: Type, marker: "marker-blush" },
    { to: "/editor", label: "glyph editor", body: "draw vectors with pressure and guides.", icon: Pencil, marker: "marker-mint" },
    { to: "/imprint", label: "imprint ai", body: "turn handwriting into a real font.", icon: Sparkles, marker: "marker-peach" },
    { to: "/kerning", label: "kerning lab", body: "tune letter pairs visually.", icon: Layers, marker: "marker-lavender" },
    { to: "/inspo", label: "inspo board", body: "kanban of references and ideas.", icon: Eye, marker: "marker-butter" },
    { to: "/export", label: "export pipeline", body: "ship .ttf, .otf, .woff, .woff2.", icon: Download, marker: "marker-blush" },
  ] as const;

  return (
    <AppShell
      title="account demo"
      subtitle="a guided peek at the signed-in experience. no account needed."
    >
      <div className="paper-card mb-6 flex flex-wrap items-center justify-between gap-4 p-5 marker-butter">
        <div className="flex items-center gap-3">
          <Eye size={18} strokeWidth={1.6} />
          <div>
            <div className="text-sm">you're in demo mode</div>
            <div className="text-[11px] text-muted-foreground lowercase">
              nothing saves. sign up to keep your fonts.
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to="/auth" className="blob-btn bg-foreground px-4 py-2 text-sm text-background">
            create account
          </Link>
          <Link to="/auth" className="blob-btn paper-card px-4 py-2 text-sm">
            sign in
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="paper-card p-5">
            <div className={`${s.marker} inline-grid h-10 w-10 place-items-center rounded-full`}>
              <s.icon size={16} strokeWidth={1.6} />
            </div>
            <div className="font-serif-display mt-3 text-4xl">{s.value}</div>
            <div className="mt-1 text-xs text-muted-foreground lowercase">{s.label}</div>
          </div>
        ))}
      </section>

      <section className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="paper-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-hand text-3xl">sample fonts</h2>
            <Link to="/fonts" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              all fonts <ArrowRight size={12} />
            </Link>
          </div>
          <ul className="divide-y divide-dashed divide-border">
            {recent.map((f) => {
              const pct = completion(f);
              return (
                <li key={f.id} className="flex items-center gap-4 py-3">
                  <div className="font-hand text-2xl">Aa</div>
                  <div className="flex-1">
                    <div className="text-sm">{f.name}</div>
                    <div className="text-[11px] text-muted-foreground lowercase">
                      {Object.keys(f.glyphs ?? {}).length} glyphs . {pct}% done
                    </div>
                  </div>
                  <Link to="/editor" className="text-xs text-muted-foreground hover:text-foreground">
                    open
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="paper-card p-6">
          <h2 className="font-hand text-3xl">tour the studio</h2>
          <div className="mt-4 grid gap-3">
            {tour.map((a) => (
              <Link
                key={a.label}
                to={a.to}
                className="pencil-border-soft flex items-center gap-3 p-3 hover:bg-secondary"
              >
                <div className={`${a.marker} grid h-10 w-10 place-items-center rounded-full`}>
                  <a.icon size={16} strokeWidth={1.6} />
                </div>
                <div className="flex-1">
                  <div className="text-sm lowercase">{a.label}</div>
                  <div className="text-[11px] text-muted-foreground">{a.body}</div>
                </div>
                <ArrowRight size={14} className="text-muted-foreground" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8 paper-card p-6">
        <h2 className="font-hand text-3xl">what an account unlocks</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["cloud sync", "your sketchbook on every device."],
            ["unlimited fonts", "no cap on projects or glyphs."],
            ["imprint ai", "convert handwriting samples into fonts."],
            ["pro exports", "variable fonts and webfont kits."],
            ["version history", "rewind any glyph, any time."],
            ["share links", "send a live preview to anyone."],
          ].map(([t, d]) => (
            <div key={t} className="pencil-border-soft p-4">
              <div className="text-sm lowercase">{t}</div>
              <div className="text-[11px] text-muted-foreground">{d}</div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link to="/auth" className="blob-btn bg-foreground px-5 py-2 text-sm text-background">
            start free
          </Link>
          <Link to="/features" className="blob-btn paper-card px-5 py-2 text-sm">
            see all features
          </Link>
        </div>
      </section>
    </AppShell>
  );
}