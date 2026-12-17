import { createContext, useContext } from "react";
import type { Utilisateur } from "@/lib/graphql/account";

/**
 * unknown: not checked yet (no request is sent on public pages such as the landing page);
 * checking: monProfil in progress; authenticated / anonymous: session valid or absent;
 * unreachable: the backend could not be reached, so the session state is unknown.
 */
export type SessionStatus = "unknown" | "checking" | "authenticated" | "anonymous" | "unreachable";

export type SessionContextValue = {
  status: SessionStatus;
  /** Public profile returned by monProfil, kept in React memory only. */
  user: Utilisateur | null;
  /** Message explaining an "unreachable" status. */
  error: string | null;
  /** True when the last session ended because the server reported it expired (not a sign-out). */
  expired: boolean;
  checkSession: () => Promise<void>;
  login: (email: string, motDePasse: string) => Promise<Utilisateur>;
  register: (nom: string, email: string, motDePasse: string) => Promise<Utilisateur>;
  /** Resolves to false when the server could not confirm the sign-out (local state is cleared anyway). */
  logout: () => Promise<boolean>;
};

export const SessionContext = createContext<SessionContextValue | null>(null);

export const useSession = () => {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside <SessionProvider>.");
  return context;
};

/** Initials for the avatar, from the account name. */
export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";
