import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { connecter, deconnecter, inscrire, monProfil, type Utilisateur } from "@/lib/graphql/account";
import { clearCsrfToken, GraphQLRequestError, refreshCsrfToken } from "@/lib/graphql/client";
import { SessionContext, type SessionContextValue, type SessionStatus } from "./sessionContext";

/**
 * VulnVerse account session, backed by the Spring Security session cookie.
 * Nothing is stored in localStorage/sessionStorage: on reload the session is checked again with monProfil.
 */
const SessionProvider = ({ children }: { children: ReactNode }) => {
  const [status, setStatus] = useState<SessionStatus>("unknown");
  const [user, setUser] = useState<Utilisateur | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const checking = useRef<Promise<void> | null>(null);
  const queryClient = useQueryClient();

  /** Private data never outlives the session that loaded it. */
  const endSession = useCallback(
    (sessionExpired: boolean) => {
      queryClient.cancelQueries();
      queryClient.clear();
      clearCsrfToken();
      setUser(null);
      setError(null);
      setExpired(sessionExpired);
      setStatus("anonymous");
    },
    [queryClient],
  );

  // Any data request answered with UNAUTHORIZED (session expired on the server) ends the session here too.
  useEffect(() => {
    const onError = (error: unknown) => {
      if (error instanceof GraphQLRequestError && error.kind === "unauthenticated") endSession(true);
    };
    const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") onError(event.action.error);
    });
    const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") onError(event.action.error);
    });
    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient, endSession]);

  const checkSession = useCallback(() => {
    if (checking.current) return checking.current;
    const run = (async () => {
      setStatus("checking");
      setError(null);
      try {
        const profile = await monProfil();
        setUser(profile);
        setStatus("authenticated");
      } catch (caught) {
        setUser(null);
        const reachable = caught instanceof GraphQLRequestError && (caught.kind === "unauthenticated" || caught.kind === "forbidden" || caught.kind === "graphql");
        // A GraphQL refusal of monProfil means "no valid session"; a network or server failure leaves it unknown.
        setStatus(reachable ? "anonymous" : "unreachable");
        setError(reachable ? null : caught instanceof Error ? caught.message : "Le serveur VulnVerse est injoignable.");
      }
    })().finally(() => {
      checking.current = null;
    });
    checking.current = run;
    return run;
  }, []);

  const login = useCallback(async (email: string, motDePasse: string) => {
    await connecter(email, motDePasse);
    // A new account must never see data cached for a previous one.
    queryClient.clear();
    // Spring Security rotates the CSRF token on authentication.
    clearCsrfToken();
    await refreshCsrfToken();
    const profile = await monProfil();
    setUser(profile);
    setError(null);
    setExpired(false);
    setStatus("authenticated");
    return profile;
  }, [queryClient]);

  const register = useCallback((nom: string, email: string, motDePasse: string) => inscrire(nom, email, motDePasse), []);

  const logout = useCallback(async () => {
    let confirmed = false;
    try {
      confirmed = await deconnecter();
    } catch {
      confirmed = false;
    } finally {
      // The session, its CSRF token and every private cache are forgotten locally.
      endSession(false);
    }
    return confirmed;
  }, [endSession]);

  const value = useMemo<SessionContextValue>(
    () => ({ status, user, error, expired, checkSession, login, register, logout }),
    [status, user, error, expired, checkSession, login, register, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export default SessionProvider;
