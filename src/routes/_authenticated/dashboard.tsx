import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Pencil, Download, Sparkles, ArrowRight, Type, Layers } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useFontStore, completion } from "@/lib/font-store";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [
      { title: "dashboard - fontasy" },
      { name: "description", content: "return to your fontasy projects, recent fonts, and studio tools." },
      { property: "og:title", content: "dashboard - fontasy" },
      { property: "og:description", content: "return to your fontasy projects, recent fonts, and studio tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: DashboardPage,
});

function DashboardPage() {
  const fonts = useFontStore((s) => s.fonts);
  const [name, setName] = useState<string>("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const n = data.user?.email?.split("@")[0] ?? "friend";
      setName(n);
    });
  }, []);

  const totalGlyphs = fonts.reduce((sum, f) => sum + Object.keys(f.glyphs ?? {}).length, 0);
  const inProgress = fonts.filter((f) => completion(f) < 100).length;
  const recent = [...fonts].slice(0, 4);

  const stats = [
    { label: "fonts", value: fonts.length, marker: "marker-blush", icon: Type },
    { label: "glyphs drawn", value: totalGlyphs, marker: "marker-mint", icon: Pencil },
    { label: "in progress", value: inProgress, marker: "marker-peach", icon: Layers },
    { label: "exported", value: 0, marker: "marker-butter", icon: Download },
  ];

  const quickActions = [
    { to: "/fonts", label: "new font", body: "blank canvas, your rules.", icon: Plus, marker: "marker-blush" },
    { to: "/editor", label: "open editor", body: "back to the last glyph you touched.", icon: Pencil, marker: "marker-mint" },
    { to: "/imprint", label: "import handwriting", body: "snap a photo, get a font.", icon: Sparkles, marker: "marker-peach" },
    { to: "/export", label: "export", body: "ship .ttf, .otf, .woff2.", icon: Download, marker: "marker-butter" },
  ] as const;

  return (
    <AppShell
      title={`hello, ${name || "friend"}`}
      subtitle="here's your sketchbook. pick up where you left off."
    >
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
            <h2 className="font-hand text-3xl">recent fonts</h2>
            <Link to="/fonts" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              all fonts <ArrowRight size={12} />
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="pencil-border-soft flex flex-col items-center gap-3 p-10 text-center">
              <div className="font-hand text-2xl">nothing here yet</div>
              <p className="max-w-xs text-sm text-muted-foreground">
                start your first font and it'll show up here, half-finished and lovable.
              </p>
              <Link
                to="/fonts"
                className="inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm text-background"
              >
                <Plus size={14} /> create font
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-dashed divide-border">
              {recent.map((f) => {
                const pct = completion(f);
                return (
                  <li key={f.id} className="flex items-center gap-4 py-3">
                    <div className="font-hand text-2xl" style={{ fontFamily: f.name }}>Aa</div>
                    <div className="flex-1">
                      <div className="text-sm">{f.name}</div>
                      <div className="text-[11px] text-muted-foreground lowercase">
                        {Object.keys(f.glyphs ?? {}).length} glyphs . {pct}% done
                      </div>
                    </div>
                    <Link
                      to="/editor"
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      open
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="paper-card p-6">
          <h2 className="font-hand text-3xl">quick actions</h2>
          <div className="mt-4 grid gap-3">
            {quickActions.map((a) => (
              <Link
                key={a.to}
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
    </AppShell>
  );
}