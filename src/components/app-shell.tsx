import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { DocumentShell } from "./layout/document-shell";

interface Props {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  backTo?: string;
}

export function AppShell({ title, subtitle, actions, children, backTo }: Props) {
  return (
    <DocumentShell {...(actions ? { actions } : {})}>
      <div className="document-strip flex items-center justify-between gap-3"><span>fontasy / {title}</span>{backTo && <Link to={backTo} className="flex items-center gap-1"><ChevronLeft size={14} /> back</Link>}</div>
      <div className="border-b border-primary/40 px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="font-serif text-5xl text-primary sm:text-6xl">{title}</h1>
        {subtitle && <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="px-5 py-8 sm:px-8">{children}</div>
    </DocumentShell>
  );
}
