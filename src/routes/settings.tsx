import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { User, CreditCard, PenTool, HardDrive, HelpCircle, MessageCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [
      { title: "settings - fontasy" },
      { name: "description", content: "manage your fontasy account and editor preferences." },
      { property: "og:title", content: "settings - fontasy" },
      { property: "og:description", content: "manage your fontasy account and editor preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: SettingsPage,
});

const sections = [
  { id: "account", icon: User, label: "account", marker: "marker-blush" },
  { id: "billing", icon: CreditCard, label: "billing", marker: "marker-mint" },
  { id: "editor", icon: PenTool, label: "editor", marker: "marker-lavender" },
  { id: "storage", icon: HardDrive, label: "storage", marker: "marker-peach" },
  { id: "faq", icon: HelpCircle, label: "faq", marker: "marker-butter" },
  { id: "support", icon: MessageCircle, label: "support", marker: "marker-blush" },
] as const;

function SettingsPage() {
  const [active, setActive] = useState<(typeof sections)[number]["id"]>("account");
  return (
    <AppShell title="settings" subtitle="account, billing, and the small editor preferences.">
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <nav className="paper-card flex flex-col gap-1 p-3">
          {sections.map((s) => {
            const Icon = s.icon;
            const on = active === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setActive(s.id)}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm lowercase transition ${on ? s.marker : "hover:bg-secondary text-muted-foreground"}`}
              >
                <Icon size={16} strokeWidth={1.6} />
                {s.label}
              </button>
            );
          })}
        </nav>

        <div className="paper-card p-7">
          {active === "account" && (
            <div className="space-y-5">
              <h2 className="font-hand text-3xl">account</h2>
              <Row label="display name" value="anonymous designer" />
              <Row label="email" value="you@fontasy.studio" />
              <Row label="handle" value="@you" />
              <button className="blob-btn bg-foreground px-5 py-2 text-sm text-background">save changes</button>
            </div>
          )}
          {active === "billing" && (
            <div className="space-y-5">
              <h2 className="font-hand text-3xl">billing</h2>
              <div className="pencil-border-soft p-5">
                <div className="text-xs text-muted-foreground">current plan</div>
                <div className="font-hand text-2xl">free sketchbook</div>
                <p className="mt-1 text-sm text-muted-foreground">3 fonts, 500 glyphs, basic exports.</p>
              </div>
              <button className="blob-btn marker-peach px-5 py-2 text-sm">upgrade to studio</button>
            </div>
          )}
          {active === "editor" && (
            <div className="space-y-5">
              <h2 className="font-hand text-3xl">editor preferences</h2>
              <Toggle label="pressure-sensitive pen" desc="use stylus pressure for stroke weight." defaultOn />
              <Toggle label="show typographic guides" desc="baseline, x-height, cap height, descender." defaultOn />
              <Toggle label="auto-save while drawing" desc="quietly saves every few seconds." />
              <Row label="default canvas size" value="1000 upm" />
              <Row label="grid units" value="50" />
            </div>
          )}
          {active === "storage" && (
            <div className="space-y-5">
              <h2 className="font-hand text-3xl">storage</h2>
              <div className="grid grid-cols-3 gap-3">
                <Stat n="3" l="fonts" />
                <Stat n="186" l="glyphs drawn" />
                <Stat n="2.4mb" l="local data" />
              </div>
              <p className="text-sm text-muted-foreground">projects live in your browser. exports go to your downloads folder.</p>
            </div>
          )}
          {active === "faq" && (
            <div className="space-y-4">
              <h2 className="font-hand text-3xl">faq</h2>
              {[
                { q: "can i import an existing font?", a: "yes, drop a .ttf or .otf into templates and we will trace it." },
                { q: "is my work private?", a: "everything stays in your browser until you choose to publish." },
                { q: "what makes a good first font?", a: "start with the lowercase a, o, n. they teach you the rhythm." },
              ].map((item) => (
                <details key={item.q} className="pencil-border-soft p-4">
                  <summary className="cursor-pointer font-hand text-xl">{item.q}</summary>
                  <p className="mt-2 text-sm text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          )}
          {active === "support" && (
            <div className="space-y-4">
              <h2 className="font-hand text-3xl">support</h2>
              <p className="text-sm text-muted-foreground">we are a small studio. write us a letter and we will write back, slowly and warmly.</p>
              <textarea
                rows={6}
                placeholder="what is on your mind?"
                className="w-full rounded-2xl pencil-border-soft bg-transparent p-4 text-sm outline-none"
              />
              <button className="blob-btn bg-foreground px-5 py-2 text-sm text-background">send a note</button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground lowercase">{label}</div>
      <input
        defaultValue={value}
        className="mt-1 w-full rounded-2xl pencil-border-soft bg-transparent px-3 py-2 text-sm outline-none"
      />
    </div>
  );
}

function Toggle({ label, desc, defaultOn = false }: { label: string; desc: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div className="flex items-start justify-between gap-4 pencil-border-soft p-4">
      <div>
        <div className="text-sm">{label}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <button
        onClick={() => setOn((v) => !v)}
        className={`relative h-7 w-12 rounded-full transition ${on ? "bg-foreground" : "bg-secondary"}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-background transition ${on ? "left-6" : "left-1"}`} />
      </button>
    </div>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <div className="pencil-border-soft p-4 text-center">
      <div className="font-hand text-3xl">{n}</div>
      <div className="text-[11px] text-muted-foreground lowercase">{l}</div>
    </div>
  );
}