import { createFileRoute } from "@tanstack/react-router";
import { Download, FileText, Globe, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { useFontStore, completion } from "@/lib/font-store";
import { downloadFont, type FontFormat } from "@/lib/font-engine";

export const Route = createFileRoute("/export")({
  head: () => ({
    meta: [
      { title: "export - fontasy" },
      { name: "description", content: "download your font as ttf, otf, woff or woff2." },
    
      { property: "og:title", content: "export - fontasy" },
      { property: "og:description", content: "download your font as ttf, otf, woff or woff2." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExportPage,
});

function ExportPage() {
  const font = useFontStore((s) => s.fonts.find((f) => f.id === s.activeFontId)!);
  const c = completion(font);
  const [busy, setBusy] = useState<FontFormat | null>(null);

  const handleDownload = async (fmt: FontFormat) => {
    if (busy) return;
    setBusy(fmt);
    try {
      await downloadFont(font, fmt);
      toast.success(`exported .${fmt}`);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? `could not export .${fmt}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppShell title="export" subtitle="ship your font into the world.">
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="paper-card p-8">
          <div className="text-xs text-muted-foreground">currently exporting</div>
          <div className="mt-1 font-serif-display text-5xl">{font.name}</div>
          <p className="mt-2 text-sm text-muted-foreground">{font.description}</p>
          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div className="h-full marker-blush" style={{ width: `${c}%` }} />
          </div>
          <div className="mt-2 text-xs text-muted-foreground">{c}% complete . {Object.keys(font.glyphs).length} glyphs</div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {(["ttf", "otf", "woff", "woff2"] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => handleDownload(fmt)}
                disabled={busy !== null}
                className="paper-card flex items-center justify-between px-5 py-4 text-left transition hover:-translate-y-0.5 disabled:opacity-60"
              >
                <div>
                  <div className="font-hand text-2xl">.{fmt}</div>
                  <div className="text-xs text-muted-foreground">
                    {fmt === "ttf" && "truetype, install everywhere"}
                    {fmt === "otf" && "opentype, with alternates"}
                    {fmt === "woff" && "for older browsers"}
                    {fmt === "woff2" && "tiny, modern web"}
                  </div>
                </div>
                {busy === fmt ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="paper-card p-6">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileText size={16} /> metadata
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <Row k="family" v={font.name} />
              <Row k="designer" v={font.designer} />
              <Row k="version" v={font.version} />
              <Row k="category" v={font.category} />
              <Row k="license" v="ofl 1.1" />
            </div>
          </div>
          <div className="paper-card p-6">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Globe size={16} /> css embed
            </div>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-secondary p-4 text-[12px] leading-relaxed">{`@font-face {
  font-family: "${font.name}";
  src: url("./${font.name.replace(/\s+/g, "-")}.woff2") format("woff2"),
       url("./${font.name.replace(/\s+/g, "-")}.ttf") format("truetype");
  font-weight: 400;
  font-style: normal;
}`}</pre>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-dashed border-border pb-2 last:border-0">
      <span className="text-muted-foreground lowercase">{k}</span>
      <span className="lowercase">{v}</span>
    </div>
  );
}