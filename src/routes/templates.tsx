import { createFileRoute } from "@tanstack/react-router";
import { Upload, Printer, Camera, FileType2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/templates")({
  head: () => ({ meta: [
      { title: "templates - fontasy" },
      { name: "description", content: "explore handwriting sheets and single-glyph references for your fontasy projects." },
      { property: "og:title", content: "templates - fontasy" },
      { property: "og:description", content: "explore handwriting sheets and single-glyph references for your fontasy projects." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: TemplatesPage,
});

function TemplatesPage() {
  return (
    <AppShell title="templates" subtitle="print a sheet, fill it in, snap a photo. one letter at a time is okay.">
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="paper-card flex flex-col items-center justify-center gap-3 p-12 text-center" style={{ borderStyle: "dashed" }}>
          <div className="grid h-14 w-14 place-items-center rounded-2xl marker-mint">
            <Upload size={20} strokeWidth={1.6} />
          </div>
          <div className="font-hand text-3xl">drop your sheet here</div>
          <p className="max-w-sm text-sm text-muted-foreground">
            png, jpg, pdf or heic. we will auto-crop each cell and preview a trace before importing.
          </p>
          <div className="mt-3 flex gap-2">
            <button className="paper-card inline-flex items-center gap-2 px-4 py-2 text-sm"><Camera size={14} /> from camera</button>
            <button className="paper-card inline-flex items-center gap-2 px-4 py-2 text-sm"><FileType2 size={14} /> single glyph</button>
          </div>
        </div>
        <div className="flex flex-col gap-5">
          {[
            { t: "uppercase sheet", d: "a–z in a 5x6 grid", marker: "marker-blush" },
            { t: "lowercase sheet", d: "a–z plus accents", marker: "marker-lavender" },
            { t: "punctuation sheet", d: "the small but important ones", marker: "marker-peach" },
            { t: "multilingual starter", d: "latin + greek + cyrillic", marker: "marker-mint" },
          ].map((row) => (
            <div key={row.t} className="paper-card flex items-center gap-4 p-4">
              <div className={`grid h-12 w-12 place-items-center rounded-2xl ${row.marker}`}>
                <Printer size={18} strokeWidth={1.6} />
              </div>
              <div className="flex-1">
                <div className="font-hand text-xl">{row.t}</div>
                <div className="text-xs text-muted-foreground">{row.d}</div>
              </div>
              <button className="pencil-border-soft rounded-2xl px-3 py-1.5 text-sm">download</button>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}