import { graphqlRequest } from "./client";

/**
 * Dependency operations of docs/backend-contract/schema.graphqls (F6.2B).
 * Dependance exposes no project field: the project is known from the listerDependancesProjet call
 * (or the route), and the backend checks that it belongs to the signed-in account.
 * id is nullable in the contract (temporary dependencies of independent analyses): a dependency
 * without id is never edited or deleted.
 */

export type Dependance = { id: string | null; groupId: string; artifactId: string; version: string };

export type DependanceInput = { groupId: string; artifactId: string; version: string };

const DEPENDANCE_FIELDS = "id groupId artifactId version";

export const listerDependancesProjet = async (projetId: string): Promise<Dependance[]> => {
  const data = await graphqlRequest<{ listerDependancesProjet: Dependance[] }>(
    `query ListerDependancesProjet($projetId: ID!) { listerDependancesProjet(projetId: $projetId) { ${DEPENDANCE_FIELDS} } }`,
    { projetId },
  );
  return data.listerDependancesProjet;
};

/** Null when the backend has no dependency with this id for the current user. */
export const obtenirDependance = async (id: string): Promise<Dependance | null> => {
  const data = await graphqlRequest<{ obtenirDependance: Dependance | null }>(`query ObtenirDependance($id: ID!) { obtenirDependance(id: $id) { ${DEPENDANCE_FIELDS} } }`, { id });
  return data.obtenirDependance;
};

export const ajouterDependance = async (projetId: string, { groupId, artifactId, version }: DependanceInput): Promise<Dependance> => {
  const data = await graphqlRequest<{ ajouterDependance: Dependance }>(
    `mutation AjouterDependance($projetId: ID!, $groupId: String!, $artifactId: String!, $version: String!) { ajouterDependance(projetId: $projetId, groupId: $groupId, artifactId: $artifactId, version: $version) { ${DEPENDANCE_FIELDS} } }`,
    { projetId, groupId, artifactId, version },
  );
  return data.ajouterDependance;
};

export const modifierDependance = async (id: string, { groupId, artifactId, version }: DependanceInput): Promise<Dependance> => {
  const data = await graphqlRequest<{ modifierDependance: Dependance }>(
    `mutation ModifierDependance($id: ID!, $groupId: String!, $artifactId: String!, $version: String!) { modifierDependance(id: $id, groupId: $groupId, artifactId: $artifactId, version: $version) { ${DEPENDANCE_FIELDS} } }`,
    { id, groupId, artifactId, version },
  );
  return data.modifierDependance;
};

export const supprimerDependance = async (id: string): Promise<boolean> => {
  const data = await graphqlRequest<{ supprimerDependance: boolean }>("mutation SupprimerDependance($id: ID!) { supprimerDependance(id: $id) }", { id });
  return data.supprimerDependance;
};
