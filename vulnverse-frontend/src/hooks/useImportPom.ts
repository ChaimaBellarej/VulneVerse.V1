import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/auth/sessionContext";
import { GraphQLRequestError } from "@/lib/graphql/client";
import { ajouterDependance, listerDependancesProjet } from "@/lib/graphql/dependencies";
import { formatCoordinates } from "@/lib/mavenCoordinates";
import type { DependencyInput } from "@/types/vulnverse";
import { analysisKeys } from "./analysisKeys";
import { dependencyKeys } from "./useDependencies";
import { projectKeys } from "./useProjects";

/**
 * Saves the dependencies confirmed from a pom.xml through the existing GraphQL operations
 * (creerProjet, listerDependancesProjet, ajouterDependance), at most CONCURRENCY calls at a time.
 * Coordinates already present in the project are skipped, so a retry never creates duplicates.
 * The whole run is a mutation, so an expired session ends the session like any other request.
 */

export const IMPORT_CONCURRENCY = 3;

export type ImportItem = { key: number; input: DependencyInput };
export type ImportItemState = { status: "pending" | "saving" | "saved" | "skipped" | "failed"; message: string | null };
const coordinatesKey = (input: DependencyInput) => formatCoordinates(input);

export const useImportPom = () => {
  const queryClient = useQueryClient();
  const userId = useSession().user?.id ?? "";
  const [project, setProject] = useState<{ id: string; nom: string } | null>(null);
  const [states, setStates] = useState<Record<number, ImportItemState>>({});

  const setState = useCallback((key: number, state: ImportItemState) => setStates((current) => ({ ...current, [key]: state })), []);

  const mutation = useMutation({
    mutationFn: async ({ project: destination, items }: { project: { id: string; nom: string }; items: ImportItem[] }) => {
      setProject(destination);
      const projetId = destination.id;

      // 2. What the project already has (avoids duplicates, also after a partial failure).
      const existing = new Set((await listerDependancesProjet(projetId)).map((dependency) => coordinatesKey(dependency)));
      const queue: ImportItem[] = [];
      items.forEach((item) => {
        if (existing.has(coordinatesKey(item.input))) setState(item.key, { status: "skipped", message: "Déjà présente dans le projet." });
        else {
          existing.add(coordinatesKey(item.input));
          setState(item.key, { status: "pending", message: null });
          queue.push(item);
        }
      });

      // 3. Controlled concurrency; one failure never stops the others, an expired session stops everything.
      let fatal: unknown = null;
      const worker = async () => {
        while (queue.length && !fatal) {
          const item = queue.shift();
          if (!item) return;
          setState(item.key, { status: "saving", message: null });
          try {
            await ajouterDependance(projetId, item.input);
            setState(item.key, { status: "saved", message: null });
          } catch (error) {
            if (error instanceof GraphQLRequestError && (error.kind === "unauthenticated" || error.kind === "network")) fatal = error;
            setState(item.key, { status: "failed", message: error instanceof Error ? error.message : "Erreur inattendue." });
          }
        }
      };
      await Promise.all(Array.from({ length: IMPORT_CONCURRENCY }, worker));

      // 4. Every view of this project is refreshed; a previous analysis no longer matches it.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKeys.list(userId) }),
        queryClient.invalidateQueries({ queryKey: ["user", userId, "history"] }),
        queryClient.invalidateQueries({ queryKey: dependencyKeys.project(userId, projetId) }),
      ]);
      queryClient.removeQueries({ queryKey: analysisKeys.projectAll(userId, projetId) });
      if (fatal) throw fatal;
      return destination;
    },
  });

  /** Forgets the target project and statuses, for a new file. */
  const reset = () => {
    setProject(null);
    setStates({});
    mutation.reset();
  };

  return { ...mutation, project, states, reset };
};
