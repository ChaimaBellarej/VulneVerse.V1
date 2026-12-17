import type { DependencyInput } from "@/types/vulnverse";

const coordinates = (input: DependencyInput) => `${input.groupId}:${input.artifactId}:${input.version}`;

/**
 * Cache keys of the temporary analysis and SmartFix results (TanStack Query memory only, never persisted).
 * Scoped by user; the whole cache is cleared on sign-in, sign-out and session expiry.
 * Project bilans with and without corrections have distinct keys, so they are never mixed.
 */
export const analysisKeys = {
  all: (userId: string) => ["user", userId, "analysis"] as const,
  dependencies: (userId: string) => ["user", userId, "analysis", "dependency"] as const,
  dependency: (userId: string, input: DependencyInput) => ["user", userId, "analysis", "dependency", coordinates(input)] as const,
  corrections: (userId: string, input: DependencyInput) => ["user", userId, "analysis", "corrections", coordinates(input)] as const,
  projects: (userId: string) => ["user", userId, "analysis", "project"] as const,
  /** Both bilans (with and without corrections) of one project. */
  projectAll: (userId: string, projetId: string) => ["user", userId, "analysis", "project", projetId] as const,
  project: (userId: string, projetId: string, withCorrections: boolean) =>
    ["user", userId, "analysis", "project", projetId, withCorrections ? "avec-corrections" : "sans-corrections"] as const,
};
