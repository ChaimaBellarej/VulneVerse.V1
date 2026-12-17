import { severityLevel, severityOrder } from "@/lib/severity";
import { cn } from "@/lib/utils";
import type { SeverityLevel, Vulnerability } from "@/types/vulnverse";

/**
 * Severity shades derived from the status tokens (danger red for security alerts, warning, muted):
 * no new palette. "unknown" is dashed and neutral so it never reads as "low".
 */
const severityStyle: Record<SeverityLevel, { label: string; className: string; bar: string }> = {
  critical: { label: "Critique", className: "bg-danger text-white", bar: "bg-danger" },
  high: { label: "Élevée", className: "bg-danger/15 text-danger ring-1 ring-inset ring-danger/40", bar: "bg-danger/60" },
  medium: { label: "Moyenne", className: "bg-warning/15 text-warning ring-1 ring-inset ring-warning/35", bar: "bg-warning" },
  low: { label: "Faible", className: "bg-foreground/5 text-foreground/80 ring-1 ring-inset ring-border", bar: "bg-foreground/40" },
  unknown: { label: "Gravité inconnue", className: "border border-dashed border-muted-foreground/50 text-muted-foreground", bar: "bg-muted-foreground/30" },
};

export const SeverityBadge = ({ severity }: { severity: string | null }) => {
  const level = severityLevel(severity);
  const style = severityStyle[level];
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium", style.className)}>
      {level === "unknown" && severity?.trim() ? "Gravité non reconnue" : style.label}
    </span>
  );
};

/** Stacked bar of advisories by severity, with a legend. Only counts provided severities; no CVSS score is computed. */
export const SeverityDistribution = ({ vulnerabilities }: { vulnerabilities: Vulnerability[] }) => {
  const counts = severityOrder.map((level) => ({ level, count: vulnerabilities.filter((item) => severityLevel(item.severity) === level).length })).filter((entry) => entry.count > 0);
  const total = vulnerabilities.length;
  if (!total) return null;
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`Répartition par gravité : ${counts.map((entry) => `${severityStyle[entry.level].label} ${entry.count}`).join(", ")}`}>
        {counts.map((entry) => (
          <span key={entry.level} className={cn("h-full border-r border-card last:border-r-0", severityStyle[entry.level].bar)} style={{ width: `${(entry.count / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {counts.map((entry) => (
          <li key={entry.level} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", severityStyle[entry.level].bar)} />
            {severityStyle[entry.level].label} <span className="text-foreground">{entry.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
