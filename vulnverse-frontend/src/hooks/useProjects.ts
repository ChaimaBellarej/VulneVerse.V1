import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/auth/sessionContext";
import { GraphQLRequestError } from "@/lib/graphql/client";
import { analysisKeys } from "./analysisKeys";
import { creerProjet, listerProjets, modifierProjet, obtenirProjet, supprimerProjet, type Projet, type ProjetInput } from "@/lib/graphql/projects";

/**
 * Real projects of the signed-in user (MySQL through GraphQL), cached with TanStack Query.
 * Keys start with the user id, and SessionProvider clears the whole cache on sign-in, sign-out
 * and session expiry: no project of one account can be shown to another.
 * Nothing here touches the demonstration store or sessionStorage.
 */

export const projectKeys = {
  list: (userId: string) => ["user", userId, "projects"] as const,
  detail: (userId: string, id: string) => ["user", userId, "project", id] as const,
};

/** NOT_FOUND, or an id the backend rejects (BAD_REQUEST): shown as "Projet introuvable", nothing more. */
export const isProjectNotFound = (error: unknown) =>
  error instanceof GraphQLRequestError && error.kind === "graphql" && error.classifications.some((value) => value === "NOT_FOUND" || value === "BAD_REQUEST");

const useUserId = () => useSession().user?.id ?? "";

/** `enabled: false` reads only what is already cached (used by the top bar, which must not fetch on every page). */
export const useProjects = (enabled = true) => {
  const userId = useUserId();
  return useQuery({ queryKey: projectKeys.list(userId), queryFn: listerProjets, enabled: enabled && Boolean(userId) });
};

/** Data is null when the project does not exist (or belongs to someone else: the backend says the same). */
export const useProjectDetail = (id: string | undefined) => {
  const userId = useUserId();
  return useQuery({
    queryKey: projectKeys.detail(userId, id ?? ""),
    queryFn: async () => {
      try {
        return await obtenirProjet(id ?? "");
      } catch (error) {
        if (isProjectNotFound(error)) return null;
        throw error;
      }
    },
    enabled: Boolean(userId && id),
  });
};

const useStoreProject = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return (project: Projet) => {
    queryClient.setQueryData(projectKeys.detail(userId, project.id), project);
    void queryClient.invalidateQueries({ queryKey: ["user", userId, "history"] });
    return queryClient.invalidateQueries({ queryKey: projectKeys.list(userId) });
  };
};

export const useCreateProject = () => {
  const store = useStoreProject();
  return useMutation({ mutationFn: (input: ProjetInput) => creerProjet(input), onSuccess: (project) => store(project) });
};

export const useUpdateProject = () => {
  const store = useStoreProject();
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: ProjetInput }) => modifierProjet(id, input), onSuccess: (project) => store(project) });
};

export const useDeleteProject = () => {
  const queryClient = useQueryClient();
  const userId = useUserId();
  const mutation = useMutation({
    mutationFn: (id: string) => supprimerProjet(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: projectKeys.list(userId) }),
  });
  /**
   * Marks the project as gone in the cache. Called by the caller after it left the project's page,
   * so that page never flashes "Projet introuvable" before the redirection.
   */
  const forget = (id: string) => {
    void queryClient.invalidateQueries({ queryKey: ["user", userId, "history"] });
    queryClient.setQueryData(projectKeys.detail(userId, id), null);
    queryClient.removeQueries({ queryKey: analysisKeys.projectAll(userId, id) });
  };
  return { ...mutation, forget };
};

/* ---------- Form rules (aligned on the backend: name required, no uniqueness, no known length limit) ---------- */

export type ProjectFormValues = { name: string; description: string };
export type ProjectFormErrors = Partial<Record<keyof ProjectFormValues, string>>;

export const validateProjectForm = (values: ProjectFormValues): ProjectFormErrors =>
  values.name.trim() ? {} : { name: "Le nom du projet est obligatoire." };

/** Trimmed name; an empty description is sent as null (the field is optional in the contract). */
export const toProjetInput = (values: ProjectFormValues): ProjetInput => ({ nom: values.name.trim(), description: values.description.trim() || null });

/** Message for a failed mutation; the backend's own validation message is shown as is. */
export const projectErrorMessage = (error: unknown) => {
  if (isProjectNotFound(error) && error instanceof GraphQLRequestError && error.classifications.includes("NOT_FOUND")) return "Projet introuvable : il a peut-être déjà été supprimé.";
  return error instanceof Error ? error.message : "Une erreur inattendue est survenue.";
};
