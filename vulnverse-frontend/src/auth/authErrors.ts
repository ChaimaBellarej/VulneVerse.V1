import { GraphQLRequestError } from "@/lib/graphql/client";

const serverMessage = (error: unknown) => (error instanceof Error ? error.message : "Une erreur inattendue est survenue.");

const isTechnical = (error: unknown) => !(error instanceof GraphQLRequestError) || error.kind === "network" || error.kind === "http";

/**
 * connecter: an unreachable server is reported as such; any refusal reads the same,
 * so the form never reveals whether an address has an account.
 */
export const loginErrorMessage = (error: unknown) => (isTechnical(error) ? serverMessage(error) : "Adresse e-mail ou mot de passe incorrect.");

/** Backend refusals about the address (e.g. "Email indisponible.") belong under the e-mail field. */
const EMAIL_SUBJECT = /e-?mail|adresse/i;
const EMAIL_REFUSAL = /indisponible|existe|déjà|deja|utilis|pris|unavailable|taken|already|duplicate|invalide/i;
const isEmailRefusal = (message: string) => EMAIL_SUBJECT.test(message) && EMAIL_REFUSAL.test(message);

/**
 * inscrire: the backend message is shown as is (it explains what was refused);
 * a refusal about the address (already used, invalid) is attached to the e-mail field.
 */
export const signupError = (error: unknown): { field?: "email"; message: string } => {
  if (isTechnical(error)) return { message: serverMessage(error) };
  const message = error instanceof GraphQLRequestError ? (error.messages[0] ?? error.message) : serverMessage(error);
  return isEmailRefusal(message) ? { field: "email", message } : { message };
};
