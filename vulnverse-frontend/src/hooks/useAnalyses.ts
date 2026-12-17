import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/auth/sessionContext";
import { analyserDependance, analyserProjet, tableauAnalyses, historiqueAnalyses, derniereAnalyse, obtenirAnalyse, type SavedAnalysis, type ResultatAnalyse, type ResultatAnalyseProjet, type Vulnerabilite } from "@/lib/graphql/analyses";
import { rechercherCorrections, type ResultatCorrections } from "@/lib/graphql/smartfix";
import type { Dependance } from "@/lib/graphql/dependencies";
import { trimCoordinates } from "@/lib/mavenCoordinates";
import type { DependencyInput, Vulnerability } from "@/types/vulnverse";
import { analysisKeys } from "./analysisKeys";

/**
 * Real OSV.dev analyses through Spring Boot GraphQL (analyserDependance / analyserProjet).
 *
 * They run only from an explicit action (mutations here, never a query that fetches on render).
 * Project reports are read from MySQL through GraphQL. Individual searches stay in session memory.
 */

export type StoredDependencyAnalysis = { input: DependencyInput; result: ResultatAnalyse; analysedAt: number };
export type StoredProjectAnalysis = { projetId: string; result: ResultatAnalyseProjet; analysedAt: number; withCorrections: boolean };
export type StoredCorrections = { input: DependencyInput; result: ResultatCorrections; analysedAt: number };

const useUserId = () => useSession().user?.id ?? "";

/** Reads a stored result without ever fetching it. */
const readOnly = { queryFn: () => Promise.reject(new Error("Résultat d’analyse absent.")), enabled: false, staleTime: Infinity, gcTime: Infinity } as const;

/** The result of this session for exact coordinates, if any. */
export const useStoredDependencyAnalysis = (input: DependencyInput | null) => {
  const userId = useUserId();
  const key = analysisKeys.dependency(userId, trimCoordinates(input ?? { groupId: "", artifactId: "", version: "" }));
  return useQuery<StoredDependencyAnalysis>({ queryKey: key, ...readOnly }).data ?? null;
};

const asStored = (saved: SavedAnalysis): StoredProjectAnalysis => ({
  projetId: saved.bilan.projetId, result: saved.bilan, analysedAt: Date.parse(saved.dateAnalyse), withCorrections: saved.avecCorrections,
});

export const useHistoryDashboard = () => {
  const user = useUserId();
  return useQuery({ queryKey: ["user", user, "history", "dashboard"], queryFn: tableauAnalyses, enabled: Boolean(user) });
};

export const useProjectHistory = (project = "") => {
  const user = useUserId();
  return useQuery({ queryKey: ["user", user, "history", project, "list"], queryFn: () => historiqueAnalyses(project), enabled: Boolean(user && project) });
};

export const useStoredProjectAnalysis = (project = "", selected = "") => {
  const user = useUserId();
  const query = useQuery({
    queryKey: ["user", user, "history", project, selected || "latest"],
    queryFn: () => selected ? obtenirAnalyse(selected) : derniereAnalyse(project),
    enabled: Boolean(user && project),
  });
  const saved = query.data?.bilan.projetId === project ? query.data : null;
  return { query, saved, latest: saved ? asStored(saved) : null };
};

/** The SmartFix result of this session for exact coordinates, if any. */
export const useStoredCorrections = (input: DependencyInput | null) => {
  const userId = useUserId();
  const key = analysisKeys.corrections(userId, trimCoordinates(input ?? { groupId: "", artifactId: "", version: "" }));
  return useQuery<StoredCorrections>({ queryKey: key, ...readOnly }).data ?? null;
};

/**
 * Every stored result of one kind, kept in sync with the cache (for the Analysis Center and the Dashboard).
 * The snapshot keeps the same array while the stored results are the same objects: cache events
 * (observers added, re-renders…) must never produce a new value, or the page would re-render in a loop.
 */
const useStoredList = <T,>(prefix: readonly unknown[]) => {
  const queryClient = useQueryClient();
  const snapshot = useRef<T[]>([]);
  const prefixKey = JSON.stringify(prefix);
  const getSnapshot = useCallback(() => {
    const next = queryClient
      .getQueriesData<T>({ queryKey: JSON.parse(prefixKey) as unknown[] })
      .map(([, data]) => data)
      .filter((data): data is T => Boolean(data));
    const previous = snapshot.current;
    if (next.length !== previous.length || next.some((item, index) => item !== previous[index])) snapshot.current = next;
    return snapshot.current;
  }, [queryClient, prefixKey]);
  const subscribe = useCallback((onChange: () => void) => queryClient.getQueryCache().subscribe(onChange), [queryClient]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};

export const useStoredDependencyAnalyses = () => useStoredList<StoredDependencyAnalysis>(analysisKeys.dependencies(useUserId()));
export const useStoredProjectAnalyses = () => {
  const dashboard = useHistoryDashboard();
  return useMemo(() => dashboard.data?.projets.flatMap((project) => project.actuelle ? [asStored(project.actuelle)] : []) ?? [], [dashboard.data]);
};

/** One bilan per project: the most recent of "with" and "without corrections" (they share the analysis figures). */
export const latestPerProject = (list: StoredProjectAnalysis[]) => {
  const map = new Map<string, StoredProjectAnalysis>();
  list.forEach((stored) => {
    const previous = map.get(stored.projetId);
    if (!previous || stored.analysedAt > previous.analysedAt) map.set(stored.projetId, stored);
  });
  return [...map.values()];
};

/** analyserDependance on (trimmed) coordinates; the caller has already validated them. */
export const useAnalyseDependency = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: (input: DependencyInput) => {
      const { groupId, artifactId, version } = trimCoordinates(input);
      return analyserDependance(groupId, artifactId, version);
    },
    onSuccess: (result, input) => {
      const trimmed = trimCoordinates(input);
      queryClient.setQueryData<StoredDependencyAnalysis>(analysisKeys.dependency(userId, trimmed), { input: trimmed, result, analysedAt: Date.now() });
    },
  });
};

/** analyserProjet(projetId, avecCorrections: false) for a real project of the user. */
/** analyserProjet for a real project of the user; avecCorrections only when the user asked for it. */
export const useAnalyseProject = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: ({ projetId, withCorrections }: { projetId: string; withCorrections: boolean }) => analyserProjet(projetId, withCorrections),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user", userId, "history"] }),
  });
};

/** rechercherCorrections on (trimmed) coordinates; the caller has already validated them. */
export const useSearchCorrections = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: (input: DependencyInput) => {
      const { groupId, artifactId, version } = trimCoordinates(input);
      return rechercherCorrections(groupId, artifactId, version);
    },
    onSuccess: (result, input) => {
      const trimmed = trimCoordinates(input);
      queryClient.setQueryData<StoredCorrections>(analysisKeys.corrections(userId, trimmed), { input: trimmed, result, analysedAt: Date.now() });
    },
  });
};

/**
 * Forgets the analysis and SmartFix results of coordinates a saved dependency no longer has
 * (after a version change or a deletion), so they are not shown again as its results.
 */
export const useForgetCoordinateResults = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return (input: DependencyInput) => {
    const trimmed = trimCoordinates(input);
    queryClient.removeQueries({ queryKey: analysisKeys.dependency(userId, trimmed) });
    queryClient.removeQueries({ queryKey: analysisKeys.corrections(userId, trimmed) });
  };
};

/* ---------- Helpers ---------- */

const signatureOf = (dependencies: Pick<Dependance, "id" | "groupId" | "artifactId" | "version">[]) =>
  dependencies
    .map((dependency) => `${dependency.id}|${dependency.groupId}:${dependency.artifactId}:${dependency.version}`)
    .sort()
    .join("\n");

/**
 * A project analysis is current only while the project still has exactly the dependencies it analysed
 * (same ids and coordinates). Mutations already drop it; this also guards against any other change.
 */
export const isProjectAnalysisCurrent = (stored: StoredProjectAnalysis, current: Pick<Dependance, "id" | "groupId" | "artifactId" | "version">[] | undefined) =>
  current !== undefined && signatureOf(stored.result.resultats.map((item) => item.dependance)) === signatureOf(current);

/** Only http(s) URLs are turned into links; anything else is not shown as a link. */
const safeUrl = (value: string | null) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
};

/** Contract advisory → the shape the F4 components display (severity kept as provided). */
export const toVulnerability = (item: Vulnerabilite): Vulnerability => ({
  id: item.id,
  summary: item.resume,
  details: item.details,
  severity: item.gravite,
  referenceUrl: safeUrl(item.referenceUrl),
});

/** "réussie avec avis", "réussie sans avis signalé" or "non effectuée" (a count of 0 is not proof of safety then). */
export type AnalysisOutcome = "vulnerable" | "clean" | "notPerformed";

export const outcomeOf = (result: ResultatAnalyse): AnalysisOutcome =>
  !result.analyseEffectuee ? "notPerformed" : result.nombreVulnerabilites > 0 || result.vulnerabilites.length > 0 ? "vulnerable" : "clean";

export const formatAnalysisTime = (timestamp: number) => new Date(timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export const useVulnerabilities = (result: ResultatAnalyse | null | undefined) => useMemo(() => (result ? result.vulnerabilites.map(toVulnerability) : []), [result]);
