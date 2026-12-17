import { useMemo } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/auth/sessionContext";
import { GraphQLRequestError } from "@/lib/graphql/client";
import {
  ajouterDependance,
  listerDependancesProjet,
  modifierDependance,
  obtenirDependance,
  supprimerDependance,
  type Dependance,
  type DependanceInput,
} from "@/lib/graphql/dependencies";
import { isProjectNotFound, useProjects } from "./useProjects";
import { analysisKeys } from "./analysisKeys";

/**
 * Real Maven dependencies of the signed-in user's projects (MySQL through GraphQL), cached with
 * TanStack Query like the projects (keys scoped by user, then project or dependency id; the whole
 * cache is cleared by SessionProvider on sign-in, sign-out and expiry). No demo store involved.
 */

/** A saved dependency with the real project it was listed under (the API returns no project field). */
export type RealDependency = { id: string; groupId: string; artifactId: string; version: string; projetId: string; projetNom: string };

export const dependencyKeys = {
  project: (userId: string, projetId: string) => ["user", userId, "project", projetId, "dependencies"] as const,
  detail: (userId: string, id: string) => ["user", userId, "dependency", id] as const,
};

const useUserId = () => useSession().user?.id ?? "";

/** Only saved dependencies (with an id) can be shown, edited or deleted. */
const withProject = (list: Dependance[], projetId: string, projetNom: string): RealDependency[] =>
  list.filter((dependency): dependency is Dependance & { id: string } => Boolean(dependency.id)).map((dependency) => ({ ...dependency, projetId, projetNom }));

/** listerDependancesProjet for one project (the project page, the add form). */
export const useProjectDependencies = (projetId: string | undefined, projetNom = "") => {
  const userId = useUserId();
  const query = useQuery({
    queryKey: dependencyKeys.project(userId, projetId ?? ""),
    queryFn: () => listerDependancesProjet(projetId ?? ""),
    enabled: Boolean(userId && projetId),
  });
  const data = useMemo(() => (query.data && projetId ? withProject(query.data, projetId, projetNom) : undefined), [query.data, projetId, projetNom]);
  return { ...query, data };
};

/**
 * Every dependency of every project of the user. There is no global query in the contract:
 * listerProjets, then one listerDependancesProjet per project (shared, cached and deduplicated with
 * the project pages). If any request fails, the list is reported as failed, never as complete.
 */
export const useAllDependencies = (onlyProjectId?: string, enabled = true) => {
  const userId = useUserId();
  const projectsQuery = useProjects(enabled);
  const projects = useMemo(() => (projectsQuery.data ?? []).filter(project => !onlyProjectId || project.id === onlyProjectId), [projectsQuery.data, onlyProjectId]);
  const combined = useQueries({
    queries: projects.map((project) => ({
      queryKey: dependencyKeys.project(userId, project.id),
      queryFn: () => listerDependancesProjet(project.id),
      enabled: enabled && Boolean(userId),
    })),
    // The combined result is structurally shared, so `lists` keeps its identity while the data is unchanged.
    combine: (results) => ({
      lists: results.map((result) => result.data),
      error: results.find((result) => result.isError)?.error ?? null,
      pending: results.some((result) => result.isPending),
      fetching: results.some((result) => result.isFetching),
      retryFailed: () => results.filter((result) => result.isError).forEach((result) => void result.refetch()),
    }),
  });

  const { lists } = combined;
  const data = useMemo(() => {
    if (!projectsQuery.data || lists.some((list) => !list)) return undefined;
    return projects.flatMap((project, index) => withProject(lists[index] as Dependance[], project.id, project.nom));
  }, [projectsQuery.data, projects, lists]);
  const failed = projectsQuery.isError || Boolean(combined.error);

  return {
    projects,
    data: failed ? undefined : data,
    isPending: !failed && (projectsQuery.isPending || combined.pending),
    isError: failed,
    error: projectsQuery.error ?? combined.error,
    isFetching: projectsQuery.isFetching || combined.fetching,
    refetch: () => {
      if (projectsQuery.isError) void projectsQuery.refetch();
      combined.retryFailed();
    },
  };
};

/** NOT_FOUND or a rejected id: "Dépendance introuvable", whoever owns it. */
export const useDependencyDetail = (id: string | undefined) => {
  const userId = useUserId();
  return useQuery({
    queryKey: dependencyKeys.detail(userId, id ?? ""),
    queryFn: async () => {
      try {
        return await obtenirDependance(id ?? "");
      } catch (error) {
        if (isProjectNotFound(error)) return null;
        throw error;
      }
    },
    enabled: Boolean(userId && id),
  });
};

const useRefreshProject = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return (projetId: string, saved?: Dependance) => {
    if (saved?.id) queryClient.setQueryData(dependencyKeys.detail(userId, saved.id), saved);
    // The project's dependencies changed: its temporary analysis no longer describes them.
    queryClient.removeQueries({ queryKey: analysisKeys.projectAll(userId, projetId) });
    void queryClient.invalidateQueries({ queryKey: ["user", userId, "history"] });
    return queryClient.invalidateQueries({ queryKey: dependencyKeys.project(userId, projetId) });
  };
};

export const useAddDependency = () => {
  const refresh = useRefreshProject();
  return useMutation({
    mutationFn: ({ projetId, input }: { projetId: string; input: DependanceInput }) => ajouterDependance(projetId, input),
    onSuccess: (saved, { projetId }) => refresh(projetId, saved),
  });
};

export const useUpdateDependency = () => {
  const refresh = useRefreshProject();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; projetId: string; input: DependanceInput }) => modifierDependance(id, input),
    onSuccess: (saved, { projetId }) => refresh(projetId, saved),
  });
};

export const useDeleteDependency = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  const refresh = useRefreshProject();
  const mutation = useMutation({
    mutationFn: ({ id }: { id: string; projetId: string }) => supprimerDependance(id),
    onSettled: (_result, _error, { projetId }) => refresh(projetId),
  });
  /** Marks the dependency as gone, once the caller has left its page (no "introuvable" flash). */
  const forget = (id: string) => queryClient.setQueryData(dependencyKeys.detail(userId, id), null);
  return { ...mutation, forget };
};

/**
 * Server refusal for a dependency form: a message naming one field is attached to it
 * (e.g. "Le champ version est limité à 255 caractères."), anything else is shown above the buttons.
 */
export const dependencyServerError = (error: unknown): { field?: keyof DependanceInput; message: string } => {
  const message = error instanceof Error ? error.message : "Une erreur inattendue est survenue.";
  if (error instanceof GraphQLRequestError && error.kind === "graphql") {
    const field = (["groupId", "artifactId", "version"] as const).find((name) => message.includes(name));
    if (field) return { field, message };
    if (error.classifications.includes("NOT_FOUND")) return { message: `${message} Elle a peut-être été supprimée entre-temps.` };
  }
  return { message };
};
