import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ByokProvider = "openai" | "gemini" | "openrouter";
export interface ByokSettings {
  provider: ByokProvider;
  apiKey: string;
  model: string;
}

const STORAGE_KEY = "fontasy-imprint-byok";

const PROVIDERS: { id: ByokProvider; label: string; defaultModel: string }[] = [
  { id: "openai", label: "openai", defaultModel: "gpt-4o-mini" },
  { id: "gemini", label: "google gemini", defaultModel: "gemini-2.5-flash" },
  { id: "openrouter", label: "openrouter", defaultModel: "openai/gpt-4o-mini" },
];

// the key stays in this browser only; it is sent with each analysis and never saved on our side.
export function loadByokSettings(): ByokSettings | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ByokSettings) : null;
  } catch {
    return null;
  }
}

interface ByokDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: ByokSettings | null;
  onSave: (settings: ByokSettings | null) => void;
}

export function ByokDialog({ open, onOpenChange, current, onSave }: ByokDialogProps) {
  const [provider, setProvider] = useState<ByokProvider>(current?.provider ?? "openai");
  const [apiKey, setApiKey] = useState(current?.apiKey ?? "");
  const [model, setModel] = useState(current?.model ?? PROVIDERS[0]!.defaultModel);

  const save = () => {
    const settings = { provider, apiKey: apiKey.trim(), model: model.trim() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    onSave(settings);
    onOpenChange(false);
  };

  const useBuiltIn = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    onSave(null);
    setApiKey("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">bring your own vision model</DialogTitle>
          <DialogDescription>
            imprint uses its built-in model by default. add your own key to read samples with a model you choose. the key is kept in this browser only.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="provider">
            {PROVIDERS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={provider === option.id}
                onClick={() => { setProvider(option.id); setModel(option.defaultModel); }}
                className={`rounded-full border px-3 py-1.5 text-xs ${provider === option.id ? "border-primary bg-primary text-primary-foreground" : "border-primary/40"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="byok-key">api key</Label>
            <Input id="byok-key" type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="paste your key" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="byok-model">vision model</Label>
            <Input id="byok-model" value={model} onChange={(event) => setModel(event.target.value)} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={useBuiltIn}>use built-in model</Button>
          <Button onClick={save} disabled={apiKey.trim().length < 8 || !model.trim()}>save key</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
