import type { SeverityLevel } from "@/types/vulnverse";

/** Maps a provided severity label to a level. Anything missing or unrecognised is "unknown", never "low". */
export const severityLevel = (severity: string | null): SeverityLevel => {
  const value = severity?.trim().toUpperCase();
  if (value === "CRITICAL") return "critical";
  if (value === "HIGH") return "high";
  if (value === "MEDIUM" || value === "MODERATE") return "medium";
  if (value === "LOW") return "low";
  return "unknown";
};

export const severityOrder: SeverityLevel[] = ["critical", "high", "medium", "low", "unknown"];
