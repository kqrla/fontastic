import { useEffect, useState } from "react";
import { KeyRound, ChevronDown, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

export type ByokConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

const STORAGE_KEY = "fontasy.imprint.byok";

/** The visitor's own vision-model key, kept in this browser only. */
export function readByok(): ByokConfig | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (!parsed?.apiKey) return undefined;
    return {
      apiKey: String(parsed.apiKey),
      baseUrl: String(parsed.baseUrl ?? ""),
      model: String(parsed.model ?? ""),
    };
  } catch {
    return undefined;
  }
}

export function ImprintByokPanel() {
  const [open, setOpen] = useState(false);
  const [config, setConfig] = useState<ByokConfig>({ apiKey: "", baseUrl: "", model: "" });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = readByok();
    if (stored) {
      setConfig(stored);
      setSaved(true);
    }
  }, []);

  const save = () => {
    const apiKey = config.apiKey.trim();
    if (!apiKey) {
      toast.error("paste your api key first");
      return;
    }
    const next = { apiKey, baseUrl: config.baseUrl.trim(), model: config.model.trim() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setConfig(next);
    setSaved(true);
    toast.success("using your own model key in this browser");
  };

  const clear = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setConfig({ apiKey: "", baseUrl: "", model: "" });
    setSaved(false);
    toast.success("removed your model key");
  };

  return (
    <div className="paper-card mb-6 p-5">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 text-left"
        aria-expanded={open}
      >
        <span className="marker-lavender grid h-9 w-9 place-items-center rounded-full">
          <KeyRound size={15} strokeWidth={1.6} />
        </span>
        <div className="flex-1">
          <div className="small-caps">bring your own model</div>
          <div className="text-[11px] lowercase text-muted-foreground">
            {saved ? "using your own vision key . stored in this browser" : "optional . run imprint on your own vision model key"}
          </div>
        </div>
        <ChevronDown size={16} className={`text-muted-foreground transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="mt-5 grid gap-3">
          <label className="grid gap-1 text-xs">
            <span className="small-caps text-muted-foreground">api key</span>
            <input
              type="password"
              autoComplete="off"
              placeholder="sk-..."
              value={config.apiKey}
              onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              className="w-full rounded-2xl border border-input bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs">
              <span className="small-caps text-muted-foreground">base url</span>
              <input
                type="text"
                placeholder="https://api.openai.com/v1"
                value={config.baseUrl}
                onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                className="w-full rounded-2xl border border-input bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="small-caps text-muted-foreground">vision model</span>
              <input
                type="text"
                placeholder="gpt-4o-mini"
                value={config.model}
                onChange={(e) => setConfig({ ...config, model: e.target.value })}
                className="w-full rounded-2xl border border-input bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </div>
          <p className="text-[11px] lowercase text-muted-foreground">
            any openai-compatible endpoint works. your key stays in this browser and is
            only sent with your own analysis requests.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={save}
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm text-background"
            >
              <Save size={14} /> save key
            </button>
            {saved && (
              <button
                onClick={clear}
                className="inline-flex items-center gap-2 rounded-full border border-foreground/40 px-4 py-2 text-sm"
              >
                <Trash2 size={14} /> remove
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
