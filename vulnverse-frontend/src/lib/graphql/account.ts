import { graphqlRequest } from "./client";

/**
 * Account operations of docs/backend-contract/schema.graphqls (F6.1).
 * Only the fields of the Utilisateur type are requested: id, nom, email.
 */

export type Utilisateur = { id: string; nom: string; email: string };

const UTILISATEUR_FIELDS = "id nom email";

export const inscrire = async (nom: string, email: string, motDePasse: string): Promise<Utilisateur> => {
  const data = await graphqlRequest<{ inscrire: Utilisateur }>(
    `mutation Inscrire($nom: String!, $email: String!, $motDePasse: String!) { inscrire(nom: $nom, email: $email, motDePasse: $motDePasse) { ${UTILISATEUR_FIELDS} } }`,
    { nom, email, motDePasse },
  );
  return data.inscrire;
};

export const connecter = async (email: string, motDePasse: string): Promise<Utilisateur> => {
  const data = await graphqlRequest<{ connecter: Utilisateur }>(
    `mutation Connecter($email: String!, $motDePasse: String!) { connecter(email: $email, motDePasse: $motDePasse) { ${UTILISATEUR_FIELDS} } }`,
    { email, motDePasse },
  );
  return data.connecter;
};

export const monProfil = async (): Promise<Utilisateur> => {
  const data = await graphqlRequest<{ monProfil: Utilisateur }>(`query MonProfil { monProfil { ${UTILISATEUR_FIELDS} } }`);
  return data.monProfil;
};

export const deconnecter = async (): Promise<boolean> => {
  const data = await graphqlRequest<{ deconnecter: boolean }>("mutation Deconnecter { deconnecter }");
  return data.deconnecter;
};
