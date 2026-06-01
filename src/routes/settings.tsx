import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "settings - fontasy" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <AppShell title="settings" subtitle="account, billing, and the small editor preferences.">
      <div className="grid gap-5 md:grid-cols-2">
        {[
          { t: "account", d: "name, email, profile photo." },
          { t: "billing", d: "currently on the free plan." },
          { t: "editor", d: "pen pressure, default canvas size, grid units." },
          { t: "storage", d: "your local projects and exports." },
          { t: "faq", d: "small answers to common questions." },
          { t: "support", d: "we are kind and slow to reply." },
        ].map((s) => (
          <div key={s.t} className="paper-card p-5">
            <div className="font-hand text-2xl">{s.t}</div>
            <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}