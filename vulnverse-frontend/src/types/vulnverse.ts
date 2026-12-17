/** Domain types shared by the private VulnVerse pages (shapes derived from the GraphQL contract). */

/**
 * "partial" is derived only: the project was analysed, nothing vulnerable or failed is known,
 * but some dependencies were added or changed since — so it must not read as "secure".
 */
export type ProjectAnalysisStatus = "completed" | "vulnerable" | "notAnalyzed" | "error" | "partial";

export type DependencyAnalysisStatus = "vulnerable" | "noAdvisory" | "notAnalyzed" | "error";

/**
 * One advisory returned by an analysis. The backend provides an identifier, a summary, details,
 * a severity when available and a reference URL; the GraphQL fields (resume, details, gravite,
 * referenceUrl) are mapped onto these names in src/lib/graphql.
 */
export type Vulnerability = {
  id: string;
  summary: string | null;
  details: string | null;
  /** Severity label as provided (e.g. "CRITICAL", "HIGH"); null when the source gives none. */
  severity: string | null;
  referenceUrl: string | null;
};

export type SeverityLevel = "critical" | "high" | "medium" | "low" | "unknown";

/** Maven coordinates entered by the user (ajouterDependance / modifierDependance). */
export type DependencyInput = { groupId: string; artifactId: string; version: string };
