import { Clock3, FlaskConical } from "lucide-react";
import WireSphere from "@/components/app/WireSphere";
import { cn } from "@/lib/utils";

/** Explicit marker on every simulated result: nothing here comes from OSV.dev or the backend. */
export const SimulationBadge = ({ className }: { className?: string }) => (
  <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-[11px] font-medium text-warning", className)}>
    <FlaskConical className="h-3 w-3" aria-hidden="true" />
    Simulation · Données de démonstration
  </span>
);

/** Marker on every real result: obtained from OSV.dev through the backend, kept for this session only. */
export const LiveResultBadge = ({ time, className }: { time?: string; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground", className)}>
    <Clock3 className="h-3 w-3" aria-hidden="true" />
    {time ? `Résultat OSV.dev · ${time} · temporaire` : "Résultat OSV.dev · temporaire"}
  </span>
);

/** One figure of a counters strip, in the Dashboard KPI style. */
export const StatCell = ({ label, value, caption, tone = "default", visual }: { label: string; value: React.ReactNode; caption: string; tone?: "default" | "accent" | "warning" | "success"; visual?: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 p-5">
    <div className="min-w-0">
      <p className={cn("text-[32px] font-medium leading-none", { default: "text-foreground", accent: "text-danger", warning: "text-warning", success: "text-success" }[tone])}>{value}</p>
      <p className="mt-2 text-sm text-foreground/90">{label}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{caption}</p>
    </div>
    {visual}
  </div>
);

/**
 * "Analysis in progress" panel. analyserProjet returns one global result at the end of the call,
 * so no per-dependency progress or percentage is shown: only an indeterminate sweep.
 * Static under prefers-reduced-motion (the globe stops and the sweep is not animated).
 */
export const ScanningState = ({ title, children, simulated = true }: { title: string; children: React.ReactNode; simulated?: boolean }) => (
  <div role="status" aria-live="polite" className="app-panel app-panel-accent flex flex-col items-center overflow-hidden px-6 py-10 text-center">
    <div className="relative">
      <WireSphere size={150} />
      <span aria-hidden="true" className="analysis-sweep" />
    </div>
    {simulated && <SimulationBadge className="mt-4" />}
    <p className="mt-4 text-lg text-foreground">{title}</p>
    <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{children}</p>
    <div aria-hidden="true" className="analysis-indeterminate mt-6 w-full max-w-xs" />
  </div>
);
