import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import {
  UploadCloud,
  Sparkles,
  CheckCircle2,
  Loader2,
  Wand2,
  Image as ImageIcon,
  FileText,
  Layers,
} from "lucide-react";
import { analyzeHandwriting } from "@/lib/imprint.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { ByokDialog, loadByokSettings, type ByokSettings } from "@/components/imprint/byok-dialog";

export const Route = createFileRoute("/imprint/")({
  head: () => ({
    meta: [
      { title: "imprint studio - fontasy" },
      {
        name: "description",
        content:
          "upload any lettering sample and extract a complete font. handwriting, screenshots, logos, posters, book pages.",
      },
    
      { property: "og:title", content: "imprint studio - fontasy" },
      { property: "og:description", content: "upload any lettering sample and extract a complete font. handwriting, screenshots, logos, posters, book pages." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImprintStudioPage,
});

type Stage = "idle" | "uploading" | "preprocessing" | "extracting" | "clustering" | "generating" | "done";

const STAGES: { id: Stage; label: string }[] = [
  { id: "uploading", label: "uploading sample" },
  { id: "preprocessing", label: "preprocessing & denoising" },
  { id: "extracting", label: "extracting glyph candidates" },
  { id: "clustering", label: "clustering by character" },
  { id: "generating", label: "reconstructing missing letters" },
];

type CharEntry = {
  char: string;
  status: "extracted" | "generated" | "missing";
  samples?: number;
  confidence?: number;
  note?: string;
};

function ImprintStudioPage() {
  const analyze = useServerFn(analyzeHandwriting);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof analyze>> | null>(null);
  const [selected, setSelected] = useState<CharEntry | null>(null);
  const [byokOpen, setByokOpen] = useState(false);
  const [byok, setByok] = useState<ByokSettings | null>(() => loadByokSettings());

  const reset = () => {
    setStage("idle");
    setImageUrl(null);
    setResult(null);
    setSelected(null);
  };

  const onFile = async (file: File) => {
    reset();
    setStage("uploading");
    try {
      const ext = file.name.split(".").pop() ?? "png";
      // files live under the uploader's own folder so storage rules keep each person to their samples
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("sign in to analyze a sample");
      const path = `${userData.user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("handwriting")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: signed, error: signErr } = await supabase.storage
        .from("handwriting")
        .createSignedUrl(path, 60 * 30);
      if (signErr || !signed) throw signErr ?? new Error("could not sign sample url");
      setImageUrl(signed.signedUrl);

      setStage("preprocessing");
      await new Promise((r) => setTimeout(r, 500));
      setStage("extracting");
      await new Promise((r) => setTimeout(r, 500));
      setStage("clustering");
      await new Promise((r) => setTimeout(r, 400));
      setStage("generating");

      const r = await analyze({ data: { imageUrl: signed.signedUrl, ...(byok ? { byok } : {}) } });
      setResult(r);
      setStage("done");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message ?? "could not analyze sample");
      setStage("idle");
    }
  };

  return (
    <div className="mx-auto max-w-[1300px]">
      <div className="mb-4 flex justify-end">
        <button type="button" onClick={() => setByokOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-primary/50 px-4 py-1.5 text-xs text-primary">
          <KeyRound size={14} /> {byok ? `using your ${byok.provider} key` : "use your own vision model"}
        </button>
      </div>
      <ByokDialog open={byokOpen} onOpenChange={setByokOpen} current={byok} onSave={setByok} />
      {stage === "idle" && (
        <UploadView onPick={() => fileRef.current?.click()} onDrop={onFile} />
      )}
      {stage !== "idle" && stage !== "done" && (
        <ProcessingView stage={stage} imageUrl={imageUrl} />
      )}
      {stage === "done" && result && imageUrl && (
        <ResultView
          imageUrl={imageUrl}
          result={result}
          selected={selected}
          onSelect={setSelected}
        />
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
        }}
      />
    </div>
  );
}

function UploadView({ onPick, onDrop }: { onPick: () => void; onDrop: (f: File) => void }) {
  const [drag, setDrag] = useState(false);
  return (
    <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) onDrop(f);
        }}
        onClick={onPick}
        className="paper-card flex min-h-[420px] cursor-pointer flex-col items-center justify-center p-10 text-center transition"
        style={{
          background: drag
            ? "color-mix(in oklch, var(--mint) 50%, var(--paper))"
            : "color-mix(in oklch, var(--butter) 35%, var(--paper))",
        }}
      >
        <div className="grid h-16 w-16 place-items-center rounded-full border border-dashed border-foreground/40">
          <UploadCloud size={26} strokeWidth={1.4} />
        </div>
        <h2 className="mt-5 font-serif-display text-3xl">drop any lettering here</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          handwriting, a screenshot, a logo, a poster, a book page, a sign. anything
          with letters. we read the style, pull every glyph we can see, and fill in
          the rest.
        </p>
        <button className="mt-6 rounded-full bg-foreground px-5 py-2 text-sm text-background">
          browse files
        </button>
        <p className="mt-4 small-caps text-foreground/60">png . jpg . jpeg</p>
      </motion.div>

      <div className="paper-card p-7">
        <span className="small-caps text-foreground/70">how it works</span>
        <h3 className="mt-1 font-serif-display text-2xl">
          ten quiet steps, one finished font
        </h3>
        <ol className="mt-5 space-y-3 text-sm">
          {[
            ["upload", "drop any image with lettering"],
            ["preprocess", "deskew, denoise, isolate the letterforms"],
            ["extract", "find every glyph candidate"],
            ["recognize", "identify each character"],
            ["cluster", "group every 'a' with every other 'a'"],
            ["inventory", "build a character map"],
            ["dna", "learn slant, weight, contrast, spacing, mood"],
            ["reconstruct", "generate the missing letters"],
            ["preview", "type in the recovered style"],
            ["export", "ship .ttf .otf .woff .woff2"],
          ].map(([k, v], i) => (
            <li key={k} className="flex items-start gap-3">
              <span className="grid h-6 w-6 flex-none place-items-center rounded-full border border-foreground/40 text-[11px]">
                {i + 1}
              </span>
              <div>
                <div className="small-caps">{k}</div>
                <div className="text-muted-foreground">{v}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function ProcessingView({ stage, imageUrl }: { stage: Stage; imageUrl: string | null }) {
  const reached = (s: Stage) =>
    STAGES.findIndex((x) => x.id === s) <= STAGES.findIndex((x) => x.id === stage);
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="paper-card overflow-hidden">
        {imageUrl ? (
          <img src={imageUrl} alt="sample" className="h-[420px] w-full object-contain bg-muted/40" />
        ) : (
          <div className="grid h-[420px] place-items-center text-muted-foreground">preparing...</div>
        )}
      </div>
      <div className="paper-card p-7">
        <span className="small-caps text-foreground/70">analyzing lettering</span>
        <h3 className="mt-1 font-serif-display text-2xl">reading the style</h3>
        <ul className="mt-6 space-y-3 text-sm">
          {STAGES.map((s) => {
            const done = stage !== s.id && reached(s.id);
            const active = stage === s.id;
            return (
              <li key={s.id} className="flex items-center gap-3">
                <span className="grid h-6 w-6 place-items-center rounded-full border border-foreground/30">
                  {done ? (
                    <CheckCircle2 size={14} />
                  ) : active ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-foreground/30" />
                  )}
                </span>
                <span className={active ? "" : done ? "text-muted-foreground line-through" : "text-muted-foreground"}>
                  {s.label}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function ResultView({
  imageUrl,
  result,
  selected,
  onSelect,
}: {
  imageUrl: string;
  result: { summary: string; glyphsFound: number; style: any; characters: CharEntry[] };
  selected: CharEntry | null;
  onSelect: (c: CharEntry) => void;
}) {
  const counts = {
    extracted: result.characters.filter((c) => c.status === "extracted").length,
    generated: result.characters.filter((c) => c.status === "generated").length,
    missing: result.characters.filter((c) => c.status === "missing").length,
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr_1fr]">
      {/* source */}
      <div className="paper-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-dashed border-border px-4 py-3">
          <ImageIcon size={14} /> <span className="small-caps">source</span>
        </div>
        <img src={imageUrl} alt="sample" className="max-h-[520px] w-full object-contain bg-muted/30" />
        <div className="space-y-2 p-4 text-xs">
          <div className="flex items-center justify-between"><span className="text-muted-foreground">slant</span><span>{result.style.slant}</span></div>
          <div className="flex items-center justify-between"><span className="text-muted-foreground">weight</span><span>{result.style.weight}</span></div>
          <div className="flex items-center justify-between"><span className="text-muted-foreground">roundness</span><span>{result.style.roundness}</span></div>
          <div className="flex items-center justify-between"><span className="text-muted-foreground">spacing</span><span>{result.style.spacing}</span></div>
          <div className="flex items-center justify-between"><span className="text-muted-foreground">mood</span><span>{result.style.mood}</span></div>
        </div>
      </div>

      {/* inventory */}
      <div className="paper-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers size={14} /> <span className="small-caps">character inventory</span>
          </div>
          <div className="flex gap-2 text-[11px]">
            <span className="rounded-full px-2 py-0.5" style={{ background: "color-mix(in oklch, var(--mint) 60%, var(--paper))" }}>{counts.extracted} found</span>
            <span className="rounded-full px-2 py-0.5" style={{ background: "color-mix(in oklch, var(--butter) 60%, var(--paper))" }}>{counts.generated} generated</span>
            <span className="rounded-full px-2 py-0.5" style={{ background: "color-mix(in oklch, var(--blush) 60%, var(--paper))" }}>{counts.missing} missing</span>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{result.summary}</p>
        <div className="mt-4 grid grid-cols-8 gap-2 md:grid-cols-10">
          {result.characters.map((c) => {
            const bg =
              c.status === "extracted"
                ? "color-mix(in oklch, var(--mint) 65%, var(--paper))"
                : c.status === "generated"
                ? "color-mix(in oklch, var(--butter) 65%, var(--paper))"
                : "color-mix(in oklch, var(--paper-deep) 80%, var(--paper))";
            const isSel = selected?.char === c.char;
            return (
              <button
                key={c.char}
                onClick={() => onSelect(c)}
                className={`aspect-square rounded-xl border text-lg font-serif-display transition ${isSel ? "border-foreground" : "border-foreground/20"}`}
                style={{ background: bg }}
              >
                {c.char}
              </button>
            );
          })}
        </div>
      </div>

      {/* inspector */}
      <div className="paper-card p-5">
        <div className="flex items-center gap-2">
          <Sparkles size={14} /> <span className="small-caps">inspector</span>
        </div>
        {!selected ? (
          <div className="mt-6 rounded-2xl border border-dashed border-foreground/30 p-6 text-sm text-muted-foreground">
            pick any letter to see samples and confidence.
          </div>
        ) : (
          <div className="mt-4">
            <div className="flex items-end gap-4">
              <div className="grid h-24 w-24 place-items-center rounded-2xl bg-muted/40 font-serif-display text-5xl">
                {selected.char}
              </div>
              <div className="text-sm">
                <div className="small-caps text-foreground/70">character</div>
                <div className="text-xl">{selected.char}</div>
                <div className="mt-2 text-muted-foreground">status: {selected.status}</div>
              </div>
            </div>
            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">samples</dt><dd>{selected.samples ?? 0}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">confidence</dt><dd>{Math.round((selected.confidence ?? 0) * 100)}%</dd></div>
              {selected.note && (
                <div className="rounded-xl bg-muted/40 p-3 text-muted-foreground">{selected.note}</div>
              )}
            </dl>
            <button className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm text-background">
              <Wand2 size={14} /> set as default
            </button>
          </div>
        )}
        <div className="mt-6 flex flex-col gap-2">
          <button className="inline-flex items-center justify-center gap-2 rounded-full border border-foreground/40 px-4 py-2 text-sm">
            <FileText size={14} /> download analysis report
          </button>
          <button className="inline-flex items-center justify-center gap-2 rounded-full border border-foreground/40 px-4 py-2 text-sm">
            export character sheet
          </button>
        </div>
      </div>
    </div>
  );
}
