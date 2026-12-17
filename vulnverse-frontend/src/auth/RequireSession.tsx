import { useEffect } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { RotateCw, ServerCrash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VulnVerseSymbol } from "@/components/VulnVerseLogo";
import { BACKEND_URL } from "@/lib/graphql/client";
import { useSession } from "./sessionContext";

/** Full-screen state in the VulnVerse theme, shown while the session is unknown. */
const SessionScreen = ({ children }: { children: React.ReactNode }) => (
  <div className="vulnverse-theme app-shell flex min-h-dvh items-center justify-center px-6">
    <div className="app-panel flex w-full max-w-md flex-col items-center px-6 py-10 text-center">{children}</div>
  </div>
);

/**
 * Guards the private area: checks the session with monProfil on first entry (and after a reload),
 * sends anonymous visitors to /login, and never shows private pages while the state is unknown.
 */
const RequireSession = () => {
  const { status, error, expired, checkSession } = useSession();
  const location = useLocation();

  useEffect(() => {
    if (status === "unknown") void checkSession();
  }, [status, checkSession]);

  if (status === "authenticated") return <Outlet />;
  if (status === "anonymous") return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}`, expired }} />;

  if (status === "unreachable") {
    return (
      <SessionScreen>
        <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-warning/10 text-warning ring-1 ring-warning/30">
          <ServerCrash className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-medium text-foreground">Session impossible à vérifier</h1>
        <p role="alert" className="mt-2 text-sm leading-relaxed text-muted-foreground">{error ?? "Le serveur VulnVerse est injoignable."}</p>
        <p className="mt-2 break-all font-mono text-[12px] text-muted-foreground">{BACKEND_URL}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Button variant="lime" className="rounded-xl" onClick={() => void checkSession()}><RotateCw /> Réessayer</Button>
          <Button asChild variant="outline" className="rounded-xl border-border bg-transparent hover:bg-muted hover:text-foreground">
            <Link to="/">Retour à l’accueil</Link>
          </Button>
        </div>
      </SessionScreen>
    );
  }

  return (
    <SessionScreen>
      <div role="status" aria-live="polite" className="flex flex-col items-center">
        <VulnVerseSymbol className="h-14 w-14 motion-safe:animate-pulse" tone="onDark" />
        <p className="mt-5 text-foreground">Vérification de la session…</p>
        <p className="mt-1 text-sm text-muted-foreground">Connexion au serveur VulnVerse.</p>
      </div>
    </SessionScreen>
  );
};

export default RequireSession;
