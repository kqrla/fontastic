import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

const tabs = [
  { to: "/imprint", label: "studio" },
  { to: "/imprint/about", label: "about" },
  { to: "/imprint/features", label: "features" },
] as const;

export const Route = createFileRoute("/imprint")({
  component: ImprintLayout,
});

function ImprintLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });

  return (
    <AppShell
      title="imprint"
      subtitle="extract a font from any lettering."
    >
      <div className="mb-6 flex gap-1">
        {tabs.map((t) => {
          const active = path === t.to;
          return (
            <Link
              key={t.to}
              to={t.to}
              className={`rounded-full px-4 py-1.5 text-sm transition ${
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
      <Outlet />
    </AppShell>
  );
}
