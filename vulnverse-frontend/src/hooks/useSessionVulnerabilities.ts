import { useMemo } from "react";
import { severityLevel, severityOrder } from "@/lib/severity";
import { useAllDependencies } from "./useDependencies";
import { useHistoryDashboard, isProjectAnalysisCurrent, latestPerProject, useStoredDependencyAnalyses, useStoredProjectAnalyses } from "./useAnalyses";
import type { ResultatAnalyse, Vulnerabilite } from "@/lib/graphql/analyses";
import type { SeverityLevel } from "@/types/vulnverse";

/**
 * Every result of the analyses obtained in this session (memory only, nothing is fetched or launched):
 * the current bilan of each real project (only while it still matches the project's dependencies) and
 * the one-off dependency analyses. One row per advisory, plus one row per clean or failed analysis.
 */

export type Coordinates = { groupId: string; artifactId: string; version: string };
/** Where a result comes from: a real project's analysis, or a one-off dependency analysis. */
export type ResultSource = { kind: "project"; projetId: string; projetNom: string; dependencyId: string | null } | { kind: "free" };
export type ResultBase = { key: string; coordinates: Coordinates; source: ResultSource; analysedAt: number };
export type VulnerabilityRow = ResultBase & { vulnerability: Vulnerabilite; level: SeverityLevel; url: string | null };
export type OutcomeRow = ResultBase & { outcome: "clean" | "failed"; message: string };

/** Only http(s) URLs are turned into links. */
export const safeUrl = (value: string | null) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
};

/** Dependency a row belongs to (several advisories of one dependency share it). */
export const dependencyKeyOf = (row: ResultBase) => row.key.split("#")[0];

export const useSessionVulnerabilities = () => {
  const dashboard = useHistoryDashboard();
  const storedProjects = useStoredProjectAnalyses();
  // The dependency lists are only needed (and fetched) to check project bilans, when there are some.
  const dependencies = useAllDependencies(undefined, storedProjects.length > 0);
  const storedFree = useStoredDependencyAnalyses();

  const results = useMemo(() => {
    const vulnerabilityRows: VulnerabilityRow[] = [];
    const outcomeRows: OutcomeRow[] = [];
    const projectIds: string[] = [];
    let analysedCount = 0;
    let lastAnalysis = 0;

    const add = (base: ResultBase, analyse: ResultatAnalyse | null, error: string | null) => {
      lastAnalysis = Math.max(lastAnalysis, base.analysedAt);
      if (!analyse || !analyse.analyseEffectuee) {
        outcomeRows.push({ ...base, outcome: "failed", message: error ?? analyse?.message ?? "Analyse impossible." });
        return;
      }
      analysedCount += 1;
      if (analyse.vulnerabilites.length) {
        analyse.vulnerabilites.forEach((vulnerability, index) =>
          vulnerabilityRows.push({ ...base, key: `${base.key}#${vulnerability.id}#${index}`, vulnerability, level: severityLevel(vulnerability.gravite), url: safeUrl(vulnerability.referenceUrl) }),
        );
      } else if (analyse.nombreVulnerabilites > 0) {
        // A count without the advisories themselves: never shown as clean.
        const count = analyse.nombreVulnerabilites;
        outcomeRows.push({ ...base, outcome: "failed", message: `${count} ${count > 1 ? "vulnérabilités signalées" : "vulnérabilité signalée"} sans le détail des avis.` });
      } else {
        outcomeRows.push({ ...base, outcome: "clean", message: analyse.message });
      }
    };

    latestPerProject(storedProjects).forEach((stored) => {
      const project = dependencies.projects.find((candidate) => candidate.id === stored.projetId);
      const current = dependencies.data?.filter((dependency) => dependency.projetId === stored.projetId);
      if (!project || !isProjectAnalysisCurrent(stored, current)) return;
      projectIds.push(project.id);
      stored.result.resultats.forEach((item, index) => {
        const { groupId, artifactId, version } = item.dependance;
        const source: ResultSource = { kind: "project", projetId: project.id, projetNom: project.nom, dependencyId: item.dependance.id ?? null };
        add({ key: `p${project.id}:${item.dependance.id ?? index}`, coordinates: { groupId, artifactId, version }, source, analysedAt: stored.analysedAt }, item.analyse, item.erreur);
      });
    });
    storedFree.forEach((stored) => {
      add({ key: `f:${stored.input.groupId}:${stored.input.artifactId}:${stored.input.version}`, coordinates: stored.input, source: { kind: "free" }, analysedAt: stored.analysedAt }, stored.result, null);
    });

    vulnerabilityRows.sort((a, b) => severityOrder.indexOf(a.level) - severityOrder.indexOf(b.level) || b.analysedAt - a.analysedAt);
    outcomeRows.sort((a, b) => b.analysedAt - a.analysedAt);
    return { vulnerabilityRows, outcomeRows, projectIds, analysedCount, lastAnalysis };
  }, [dependencies.projects, dependencies.data, storedProjects, storedFree]);

  return {
    ...results,
    hasResults: results.vulnerabilityRows.length + results.outcomeRows.length > 0,
    /** Project bilans exist but the dependency lists they are checked against are still loading. */
    loading: dashboard.isPending || (dependencies.isPending && storedProjects.length > 0),
    error: dashboard.error ?? dependencies.error,
    retry: () => { void dashboard.refetch(); dependencies.refetch(); },
    retrying: dashboard.isFetching || dependencies.isFetching,
  };
};
