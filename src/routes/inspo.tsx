import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/inspo")({
  head: () => ({ meta: [{ title: "inspo board - fontasy" }] }),
  component: InspoPage,
});

const columns = [
  { name: "notetaking", marker: "marker-blush", cards: ["margin scribble", "soft pencil"] },
  { name: "signature", marker: "marker-lavender", cards: ["loop & tail"] },
  { name: "calligraphy drama", marker: "marker-peach", cards: ["wedding script", "fountain"] },
  { name: "logo / display", marker: "marker-butter", cards: ["bloom display", "magnet"] },
  { name: "icons / dingbats", marker: "marker-mint", cards: ["plant kit"] },
  { name: "unfinished babies", marker: "marker-blush", cards: ["nameless 03", "tiny one"] },
];

function InspoPage() {
  return (
    <AppShell title="inspo board" subtitle="a kanban for in-progress moods. drag, pin, breathe.">
      <div className="flex gap-5 overflow-x-auto pb-4">
        {columns.map((col) => (
          <div key={col.name} className="paper-card min-w-[280px] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className={`rounded-full px-3 py-1 text-sm lowercase ${col.marker}`}>{col.name}</span>
              <button className="grid h-7 w-7 place-items-center rounded-full hover:bg-secondary">
                <Plus size={14} />
              </button>
            </div>
            <div className="flex flex-col gap-3">
              {col.cards.map((c) => (
                <div key={c} className="pencil-border-soft p-3">
                  <div className="font-hand text-xl">{c}</div>
                  <div className="text-[11px] text-muted-foreground">42 glyphs . 31% done</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}