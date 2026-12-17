import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { MoreHorizontal, Search, type LucideIcon } from "lucide-react";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { reveal } from "./motion";
import { severityChip } from "./dashboardFormat";
import type { SeverityLevel } from "@/types/vulnverse";
import { cn } from "@/lib/utils";

/**
 * Shared building blocks of the private pages, in the Smart Home template's vocabulary: section title,
 * cards (rounded-2xl bg-card p-5 shadow-sm ring-1 ring-border), rounded-full search and pills, brand action.
 */

/** Page title and subtitle (template: text-2xl font-semibold, then a muted line), with an optional action. */
export const PageHeader = ({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) => (
  <motion.header {...reveal(0)} className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <h1 className="text-balance text-2xl font-semibold text-foreground">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
    </div>
    {action}
  </motion.header>
);

/** Secondary action: a card-coloured button with the template's ring, readable on the page and inside cards. */
export const greyButtonClassName =
  "flex h-10 flex-none items-center gap-2 self-start rounded-xl bg-card px-4 text-sm font-medium text-foreground shadow-sm ring-1 ring-border transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70";
/** Main action, now in the brand colour (template: bg-brand text-background); former name kept until the pages are redone. */
export const redButtonClassName =
  "flex h-10 flex-none items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-70";

/** Grey header button that navigates. */
export const GreyLink = ({ to, icon: Icon, children }: { to: string; icon: LucideIcon; children: ReactNode }) => (
  <Link to={to} className={greyButtonClassName}>
    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> {children}
  </Link>
);

/** Main action of the table bar ("+ …"), in the brand colour. */
export const RedLink = ({ to, icon: Icon, children, className }: { to: string; icon: LucideIcon; children: ReactNode; className?: string }) => (
  <Link to={to} className={cn(redButtonClassName, className)}>
    <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> {children}
  </Link>
);

/** Template card surface, reused by the pages. */
export const cardClassName = "rounded-2xl bg-card p-5 shadow-sm ring-1 ring-border";

/** One figure in a template card; null means "Non disponible" (shown as —), never 0. */
export const StatCard = ({ label, value, caption, index, icon: Icon }: { label: string; value: number | null; caption: string; index: number; icon?: LucideIcon }) => (
  <motion.div {...reveal(index)} className={cn(cardClassName, "flex min-h-[132px] flex-col")}>
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm font-semibold text-foreground">{label}</p>
      {Icon && (
        <span aria-hidden="true" className="grid size-8 flex-none place-items-center rounded-xl bg-brand text-white">
          <Icon className="size-4" />
        </span>
      )}
    </div>
    <div className="mt-auto pt-3">
      {value === null ? (
        <span className="block text-3xl font-semibold leading-none text-muted-foreground" aria-label="Non disponible">—</span>
      ) : (
        <span className="block text-3xl font-semibold leading-none tracking-tight text-foreground">{value.toLocaleString("fr-FR")}</span>
      )}
      <p className="mt-2 truncate text-xs text-muted-foreground" title={caption}>{caption}</p>
    </div>
  </motion.div>
);

export const StatGrid = ({ label, children }: { label: string; children: ReactNode }) => (
  <section aria-label={label} className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{children}</section>
);

/** The card holding a table. */
export const TablePanel = ({ label, children }: { label: string; children: ReactNode }) => (
  <motion.section {...reveal(5)} aria-label={label} className={cn(cardClassName, "p-4 sm:p-5")}>
    {children}
  </motion.section>
);

/** Filter pills of the table bar (template: rounded-full bg-muted; the selected one in the brand colour). */
export const FilterTabs = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string; title?: string }[]; onChange: (value: T) => void }) => (
  <div role="tablist" aria-label={label} className="flex w-fit max-w-full items-center gap-2 overflow-x-auto overflow-y-hidden py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {options.map((item) => (
      <button
        key={item.id}
        type="button"
        role="tab"
        aria-selected={value === item.id}
        onClick={() => onChange(item.id)}
        title={item.title}
        className={cn(
          "flex-none whitespace-nowrap rounded-full px-3 py-1 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          value === item.id ? "bg-brand text-brand-foreground" : "bg-muted text-foreground hover:bg-[hsl(var(--vv-control-active))]",
        )}
      >
        {item.label}
      </button>
    ))}
  </div>
);

/** Search field of the table bar (template: rounded-full, background colour, border). */
export const SearchField = ({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) => (
  <div className="relative sm:w-[240px]">
    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    <label htmlFor={id} className="sr-only">{label}</label>
    <input
      id={id}
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Rechercher…"
      autoComplete="off"
      className="h-10 w-full rounded-full border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  </div>
);

/** Filters on the left, search and main action on the right. */
export const TableBar = ({ tabs, children }: { tabs: ReactNode; children: ReactNode }) => (
  <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
    {tabs}
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">{children}</div>
  </div>
);

/** "…" button opening a row's menu (template: rounded-md p-1.5 hover:bg-muted). */
export const RowMenuTrigger = ({ label }: { label: string }) => (
  <DropdownMenuTrigger asChild>
    <button
      type="button"
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-muted data-[state=open]:text-foreground"
    >
      <MoreHorizontal className="size-4" aria-hidden="true" />
    </button>
  </DropdownMenuTrigger>
);
export const rowMenuClassName = "vulnverse-theme w-[248px] rounded-xl border-border bg-popover p-1.5 text-popover-foreground shadow-md";
export const rowMenuItemClassName = "cursor-pointer justify-between gap-6 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px]";

export const SeverityChip = ({ level, raw, children }: { level: SeverityLevel; raw?: string | null; children?: ReactNode }) => {
  const style = severityChip[level];
  return (
    <span className={cn("dash-chip", level === "unknown" && "outline outline-1 outline-dashed outline-muted-foreground/50")} title={raw === undefined ? undefined : raw ? `Gravité fournie : ${raw}` : "Gravité non fournie"}>
      <style.icon className={cn("h-3.5 w-3.5", style.iconClassName)} strokeWidth={1.75} aria-hidden="true" />
      {children ?? style.label}
    </span>
  );
};
