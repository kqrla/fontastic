import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserNav } from "@/components/user-nav";
import { AppSidebar } from "@/components/app-sidebar";
import { useSidebar } from "@/components/sidebar-state";

const navigation = [
  { to: "/", label: "index" },
  { to: "/about", label: "about" },
  { to: "/features", label: "features" },
  { to: "/fonts", label: "studio" },
  { to: "/imprint", label: "imprint" },
  { to: "/inspo", label: "inspo" },
] as const;

// shared document framing keeps public pages and working tools in the same visual language.
export function DocumentShell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const toggleSidebar = useSidebar((state) => state.toggle);
  const documentName = pathname === "/" ? "index" : pathname.split("/").filter(Boolean).join(" / ");

  return (
    <div className="document-site">
      <AppSidebar />
      <div className="document-spine" aria-hidden="true">fontasy / a personal type foundry / draw, collect, grow</div>
      <header className="document-header">
        <div className="flex min-h-16 items-stretch border-b border-primary/50">
          <Button variant="ghost" size="icon" onClick={toggleSidebar} aria-label="open menu" title="open menu" className="m-2 self-center"><Menu size={18} /></Button>
          <Link to="/" className="flex items-center border-r border-primary/50 px-5 font-serif text-3xl text-primary">fontasy</Link>
          <div className="hidden flex-1 flex-col justify-center px-5 sm:flex">
            <span className="document-label">type</span>
            <span className="text-xs">a personal type foundry</span>
          </div>
          <div className="hidden flex-col justify-center border-l border-primary/50 px-5 lg:flex">
            <span className="document-label">document</span>
            <span className="text-xs">{documentName}</span>
          </div>
          <div className="ml-auto flex items-center gap-1 border-l border-primary/50 px-2 sm:px-4">
            <ThemeToggle />
            <UserNav />
          </div>
        </div>
        <nav aria-label="primary navigation" className="flex flex-wrap gap-x-6 gap-y-2 px-5 py-3">
          {navigation.map((item) => <Link key={item.to} to={item.to} activeOptions={{ exact: true }} className="text-xs text-muted-foreground hover:text-primary" activeProps={{ className: "text-xs text-primary underline underline-offset-4", "aria-current": "page" }}>{item.label}</Link>)}
          <Link to="/account/demo" className="ml-auto flex items-center gap-1 text-xs text-primary">try the demo <ArrowUpRight size={13} /></Link>
        </nav>
        {actions && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-primary/40 px-5 py-3">{actions}</div>}
      </header>
      <main>{children}</main>
      <footer className="document-footer">
        <div className="document-strip">the next page is yours</div>
        <div className="grid sm:grid-cols-[1.3fr_1fr_1fr]">
          <div className="border-b border-primary/40 p-6 sm:border-b-0 sm:border-r">
            <Link to="/" className="font-serif text-4xl text-primary">fontasy</Link>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">a little studio for letters, symbols, and everything that makes a typeface yours.</p>
          </div>
          <nav aria-label="explore" className="flex flex-col gap-2 p-6 text-sm"><span className="document-label mb-2">explore</span><Link to="/about">about</Link><Link to="/features">everything we need</Link><Link to="/imprint/about">about imprint</Link></nav>
          <nav aria-label="create" className="flex flex-col gap-2 p-6 text-sm"><span className="document-label mb-2">make something</span><Link to="/fonts">open the studio</Link><Link to="/glyphs">glyph inventory</Link><Link to="/export">export a font</Link></nav>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-primary/40 px-5 py-3 text-xs text-muted-foreground"><span>one letter at a time.</span><span>draw / collect / grow</span></div>
      </footer>
    </div>
  );
}
