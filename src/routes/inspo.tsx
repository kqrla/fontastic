import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Plus, ArrowRight, ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/inspo")({
  head: () => ({ meta: [
      { title: "inspo board - fontasy" },
      { name: "description", content: "organize lettering ideas and references on the fontasy inspiration board." },
      { property: "og:title", content: "inspo board - fontasy" },
      { property: "og:description", content: "organize lettering ideas and references on the fontasy inspiration board." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: InspoPage,
});

const initialColumns = [
  { name: "notetaking", marker: "marker-blush", cards: ["margin scribble", "soft pencil"] },
  { name: "signature", marker: "marker-lavender", cards: ["loop & tail"] },
  { name: "calligraphy drama", marker: "marker-peach", cards: ["wedding script", "fountain"] },
  { name: "logo / display", marker: "marker-butter", cards: ["bloom display", "magnet"] },
  { name: "icons / dingbats", marker: "marker-mint", cards: ["plant kit"] },
  { name: "unfinished babies", marker: "marker-blush", cards: ["nameless 03", "tiny one"] },
];

function InspoPage() {
  const [columns, setColumns] = useState(initialColumns);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const dragRef = useRef<{ col: string; card: string } | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollBy = (delta: number) => {
    scrollerRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const onDrop = (target: string) => {
    const drag = dragRef.current;
    if (!drag || drag.col === target) {
      setDragOver(null);
      return;
    }
    setColumns((cols) =>
      cols.map((c) => {
        if (c.name === drag.col) return { ...c, cards: c.cards.filter((x) => x !== drag.card) };
        if (c.name === target) return { ...c, cards: [...c.cards, drag.card] };
        return c;
      }),
    );
    dragRef.current = null;
    setDragOver(null);
  };

  return (
    <AppShell title="inspo board" subtitle="a kanban for in-progress moods. drag, pin, breathe.">
      <div className="relative">
        <div
          ref={scrollerRef}
          className="flex gap-5 overflow-x-auto pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {columns.map((col) => (
            <div
              key={col.name}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(col.name);
              }}
              onDragLeave={() => setDragOver((d) => (d === col.name ? null : d))}
              onDrop={() => onDrop(col.name)}
              className={`paper-card min-w-[280px] p-4 transition-colors ${
                dragOver === col.name ? "ring-2 ring-ring/60" : ""
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className={`rounded-full px-3 py-1 text-sm lowercase ${col.marker}`}>{col.name}</span>
                <button className="grid h-7 w-7 place-items-center rounded-full hover:bg-secondary">
                  <Plus size={14} />
                </button>
              </div>
              <div className="flex flex-col gap-3 min-h-[60px]">
                {col.cards.map((c) => (
                  <div
                    key={c}
                    draggable
                    onDragStart={() => {
                      dragRef.current = { col: col.name, card: c };
                    }}
                    onDragEnd={() => {
                      dragRef.current = null;
                      setDragOver(null);
                    }}
                    className="pencil-border-soft p-3 cursor-grab active:cursor-grabbing bg-card"
                  >
                    <div className="font-hand text-xl">{c}</div>
                    <div className="text-[11px] text-muted-foreground">42 glyphs . 31% done</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={() => scrollBy(-320)}
          aria-label="scroll left"
          className="absolute left-2 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full bg-card border border-border shadow-sm hover:bg-secondary"
        >
          <ArrowLeft size={18} />
        </button>
        <button
          onClick={() => scrollBy(320)}
          aria-label="scroll right"
          className="absolute right-2 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full bg-card border border-border shadow-sm hover:bg-secondary"
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </AppShell>
  );
}