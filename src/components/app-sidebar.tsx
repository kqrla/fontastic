import { Link, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  Type,
  Grid3x3,
  Languages,
  FileText,
  Layout,
  Settings,
  CircleUser,
  CreditCard,
  LifeBuoy,
  HelpCircle,
  X,
  Sparkles,
  Wand2,
  LayoutDashboard,
  Info,
  Stars,
} from "lucide-react";
import { useSidebar } from "./sidebar-state";

const main = [
  { to: "/dashboard", label: "dashboard", icon: LayoutDashboard },
  { to: "/fonts", label: "fonts", icon: Type },
  { to: "/glyphs", label: "glyphs", icon: Grid3x3 },
  { to: "/imprint", label: "imprint", icon: Wand2 },
  { to: "/languages", label: "languages", icon: Languages },
  { to: "/templates", label: "templates", icon: FileText },
  { to: "/inspo", label: "inspo board", icon: Layout },
  { to: "/kerning", label: "kerning lab", icon: Sparkles },
  { to: "/export", label: "export", icon: Settings },
] as const;

const bottom = [
  { to: "/about", label: "about", icon: Info },
  { to: "/features", label: "features", icon: Stars },
  { to: "/settings", label: "account", icon: CircleUser },
  { to: "/settings", label: "pricing", icon: CreditCard },
  { to: "/settings", label: "faq", icon: HelpCircle },
  { to: "/settings", label: "support", icon: LifeBuoy },
] as const;

export function AppSidebar() {
  const { open, close } = useSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={close}
            className="fixed inset-0 z-40"
            style={{
              background: "color-mix(in oklch, var(--ink) 35%, transparent)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
            }}
          />
          <motion.aside
            key="sidebar"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="fixed left-0 top-0 z-50 h-full w-[320px] p-4"
          >
            <div className="paper-card flex h-full flex-col p-5">
              <div className="flex items-center justify-between">
                <Link
                  to="/"
                  onClick={close}
                  className="font-hand text-3xl text-foreground"
                >
                  fontasy
                </Link>
                <button
                  onClick={close}
                  className="rounded-full p-2 text-muted-foreground hover:text-foreground"
                  aria-label="close menu"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="my-5 h-px bg-border" style={{ backgroundImage: "repeating-linear-gradient(90deg, var(--color-border) 0 6px, transparent 6px 10px)", height: 1, background: "transparent", borderBottom: "1px dashed var(--color-border)" }} />

              <nav className="flex flex-col gap-1">
                {main.map((item) => {
                  const active = path === item.to || (item.to !== "/fonts" && path.startsWith(item.to));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to + item.label}
                      to={item.to}
                      onClick={close}
                      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] transition-colors ${
                        active
                          ? "marker-swipe font-medium text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon size={18} strokeWidth={1.6} />
                      <span className="lowercase">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-auto">
                <div className="my-4" style={{ borderBottom: "1px dashed var(--color-border)" }} />
                <div className="flex flex-col gap-1">
                  {bottom.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        onClick={close}
                        className="flex items-center gap-3 rounded-2xl px-3 py-2 text-[14px] text-muted-foreground hover:text-foreground"
                      >
                        <Icon size={16} strokeWidth={1.6} />
                        <span className="lowercase">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
                <div className="mt-4 flex items-center gap-3 rounded-2xl bg-secondary px-3 py-2">
                  <div className="grid h-9 w-9 place-items-center rounded-full marker-mint font-hand text-lg">
                    a
                  </div>
                  <div className="leading-tight">
                    <div className="text-sm">aria</div>
                    <div className="text-xs text-muted-foreground">free plan</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}