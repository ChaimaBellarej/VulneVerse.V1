
export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "http://localhost:8090").replace(/\/+$/, "");
export const GRAPHQL_URL = `${BACKEND_URL}/graphql`;
export const CSRF_URL = `${BACKEND_URL}/csrf`;

export type GraphQLErrorKind = "network" | "unauthenticated" | "forbidden" | "http" | "graphql";

export class GraphQLRequestError extends Error {
  readonly kind: GraphQLErrorKind;
  readonly status?: number;
  /** Messages returned by the backend (GraphQL "errors"), in order. */
  readonly messages: string[];
  /** Spring GraphQL error classifications (extensions.classification), when present. */
  readonly classifications: string[];

  constructor(kind: GraphQLErrorKind, message: string, options: { status?: number; messages?: string[]; classifications?: string[] } = {}) {
    super(message);
    this.name = "GraphQLRequestError";
    this.kind = kind;
    this.status = options.status;
    this.messages = options.messages ?? [];
    this.classifications = options.classifications ?? [];
  }
}

type CsrfToken = { token: string; headerNames: string[] };
type GraphQLResponse<T> = { data?: T | null; errors?: { message?: string; extensions?: { classification?: string } }[] };

let csrfToken: CsrfToken | null = null;
let csrfRequest: Promise<CsrfToken> | null = null;

const networkError = () =>
  new GraphQLRequestError("network", `Le serveur VulnVerse est injoignable (${BACKEND_URL}). Vérifiez qu’il est démarré.`);

export const refreshCsrfToken = (): Promise<CsrfToken> => {
  csrfRequest ??= (async () => {
    let response: Response;
    try {
      response = await fetch(CSRF_URL, { credentials: "include", headers: { Accept: "application/json" } });
    } catch {
      throw networkError();
    }
    if (!response.ok) throw new GraphQLRequestError("http", `Le jeton CSRF n’a pas pu être obtenu (HTTP ${response.status}).`, { status: response.status });
    const body = await response.text();
    let token = body.trim();
    let headerNames = ["X-XSRF-TOKEN", "X-CSRF-TOKEN"];
    try {
      const parsed: unknown = JSON.parse(body);
      if (parsed && typeof parsed === "object" && typeof (parsed as { token?: unknown }).token === "string") {
        token = (parsed as { token: string }).token;
        const headerName = (parsed as { headerName?: unknown }).headerName;
        // Use the header the backend declares; without it, send the two Spring defaults.
        if (typeof headerName === "string" && headerName) headerNames = [headerName];
      }
    } catch {
      // Plain-text token: keep the body as is.
    }
    if (!token) throw new GraphQLRequestError("http", "Le serveur n’a renvoyé aucun jeton CSRF.");
    csrfToken = { token, headerNames };
    return csrfToken;
  })().finally(() => {
    csrfRequest = null;
  });
  return csrfRequest;
};

/** Forgets the token; the next request fetches a new one. */
export const clearCsrfToken = () => {
  csrfToken = null;
};

const isUnauthenticated = (classification: string) => classification === "UNAUTHORIZED" || classification === "UNAUTHENTICATED";


export const graphqlRequest = async <T>(query: string, variables?: Record<string, unknown>, retry = true): Promise<T> => {
  const csrf = csrfToken ?? (await refreshCsrfToken());
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/graphql-response+json, application/json" };
  csrf.headerNames.forEach((name) => {
    headers[name] = csrf.token;
  });

  let response: Response;
  try {
    response = await fetch(GRAPHQL_URL, { method: "POST", credentials: "include", headers, body: JSON.stringify({ query, variables }) });
  } catch {
    throw networkError();
  }

  if (response.status === 403 && retry) {
    clearCsrfToken();
    await refreshCsrfToken();
    return graphqlRequest<T>(query, variables, false);
  }
  if (response.status === 401) throw new GraphQLRequestError("unauthenticated", "Votre session a expiré. Reconnectez-vous.", { status: 401 });
  if (response.status === 403) throw new GraphQLRequestError("forbidden", "La requête a été refusée par le serveur (403).", { status: 403 });

  let body: GraphQLResponse<T>;
  try {
    body = await response.json();
  } catch {
    throw new GraphQLRequestError("http", `Réponse inattendue du serveur (HTTP ${response.status}).`, { status: response.status });
  }

  if (body.errors?.length) {
    const messages = body.errors.map((error) => error.message ?? "").filter(Boolean);
    const classifications = body.errors.map((error) => error.extensions?.classification ?? "").filter(Boolean);
    const kind = classifications.some(isUnauthenticated) ? "unauthenticated" : classifications.includes("FORBIDDEN") ? "forbidden" : "graphql";
    throw new GraphQLRequestError(kind, messages[0] ?? "Le serveur a renvoyé une erreur.", { status: response.status, messages, classifications });
  }
  if (!response.ok || body.data == null) {
    throw new GraphQLRequestError("http", `Réponse inattendue du serveur (HTTP ${response.status}).`, { status: response.status });
  }
  return body.data;
};
