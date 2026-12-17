import { graphqlRequest } from "./client";

/**
 * Project operations of docs/backend-contract/schema.graphqls (F6.2A).
 * The backend attaches each project to the authenticated user: no user id is ever sent.
 */

export type Projet = { id: string; nom: string; description: string | null; dateCreation: string };

export type ProjetInput = { nom: string; description: string | null };

const PROJET_FIELDS = "id nom description dateCreation";

export const listerProjets = async (): Promise<Projet[]> => {
  const data = await graphqlRequest<{ listerProjets: Projet[] }>(`query ListerProjets { listerProjets { ${PROJET_FIELDS} } }`);
  return data.listerProjets;
};

/** Null when the backend has no project with this id for the current user. */
export const obtenirProjet = async (id: string): Promise<Projet | null> => {
  const data = await graphqlRequest<{ obtenirProjet: Projet | null }>(`query ObtenirProjet($id: ID!) { obtenirProjet(id: $id) { ${PROJET_FIELDS} } }`, { id });
  return data.obtenirProjet;
};

export const creerProjet = async ({ nom, description }: ProjetInput): Promise<Projet> => {
  const data = await graphqlRequest<{ creerProjet: Projet }>(
    `mutation CreerProjet($nom: String!, $description: String) { creerProjet(nom: $nom, description: $description) { ${PROJET_FIELDS} } }`,
    { nom, description },
  );
  return data.creerProjet;
};

export const modifierProjet = async (id: string, { nom, description }: ProjetInput): Promise<Projet> => {
  const data = await graphqlRequest<{ modifierProjet: Projet }>(
    `mutation ModifierProjet($id: ID!, $nom: String!, $description: String) { modifierProjet(id: $id, nom: $nom, description: $description) { ${PROJET_FIELDS} } }`,
    { id, nom, description },
  );
  return data.modifierProjet;
};

export const supprimerProjet = async (id: string): Promise<boolean> => {
  const data = await graphqlRequest<{ supprimerProjet: boolean }>("mutation SupprimerProjet($id: ID!) { supprimerProjet(id: $id) }", { id });
  return data.supprimerProjet;
};
