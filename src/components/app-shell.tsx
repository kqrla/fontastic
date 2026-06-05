import { type ReactNode } from "react";
import { Menu, ChevronLeft } from "lucide-react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useSidebar } from "./sidebar-state";
import { AppSidebar } from "./app-sidebar";
import { ThemeToggle } from "./theme-toggle";
import { UserNav } from "./user-nav";

interface Props {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  backTo?: string;
}

export function AppShell({ title, subtitle, actions, children, backTo }: Props) {
  const toggle = useSidebar((s) => s.toggle);
  const path = useRouterState({ select: (r) => r.location.pathname });

  return (
    <div className="min-h-screen">
      <AppSidebar />
      <header className="sticky top-0 z-30 border-b border-dashed border-border/80 bg-background/70 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-5 py-3">
          <button
            onClick={toggle}
            className="paper-card grid h-10 w-10 place-items-center"
            aria-label="open menu"
          >
            <Menu size={18} strokeWidth={1.6} />
          </button>
          {backTo && (
            <Link
              to={backTo}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft size={16} /> back
            </Link>
          )}
          <div className="flex flex-col leading-tight">
            <Link to="/" className="font-hand text-2xl">fontasy</Link>
            <span className="text-[11px] text-muted-foreground lowercase">
              {path === "/" ? "studio" : path.slice(1)}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {actions}
            <ThemeToggle />
            <UserNav />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-5 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-hand text-5xl text-foreground">{title}</h1>
            {subtitle && (
              <p className="mt-1 max-w-xl text-sm text-muted-foreground lowercase">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}