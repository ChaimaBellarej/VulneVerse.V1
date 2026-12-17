import { CircleAlert, Flame, HelpCircle, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import type { SeverityLevel } from "@/types/vulnverse";

/** Formatting and severity styles shared by the dashboard-look pages (Vue d’ensemble, Vulnérabilités). */

export const formatDay = (timestamp: number) => new Date(timestamp).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
export const formatStamp = (timestamp: number) => `${formatDay(timestamp)} à ${new Date(timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
export const plural = (count: number, one: string, many: string) => `${count.toLocaleString("fr-FR")} ${count > 1 ? many : one}`;

/** Filled icons, like the fire and warning signs of the reference. */
export const severityChip: Record<SeverityLevel, { label: string; icon: LucideIcon; iconClassName: string }> = {
  critical: { label: "Critique", icon: Flame, iconClassName: "fill-danger text-danger" },
  high: { label: "Élevée", icon: TriangleAlert, iconClassName: "fill-[hsl(28_100%_52%)] text-[hsl(var(--vv-control))]" },
  medium: { label: "Moyenne", icon: CircleAlert, iconClassName: "fill-[hsl(40_95%_55%)] text-[hsl(var(--vv-control))]" },
  low: { label: "Faible", icon: Info, iconClassName: "fill-muted-foreground text-[hsl(var(--vv-control))]" },
  unknown: { label: "Inconnue", icon: HelpCircle, iconClassName: "fill-muted-foreground/60 text-[hsl(var(--vv-control))]" },
};

