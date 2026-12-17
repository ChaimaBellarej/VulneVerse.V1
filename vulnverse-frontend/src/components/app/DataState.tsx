import { RotateCw, ServerCrash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GraphQLRequestError } from "@/lib/graphql/client";
import { cn } from "@/lib/utils";

/** Placeholder rows while real data loads (pulse disabled under reduced motion). */
export const LoadingRows = ({ label, rows = 3, className }: { label: string; rows?: number; className?: string }) => (
  <div role="status" aria-live="polite" className={cn("space-y-2.5", className)}>
    <span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} aria-hidden="true" className="app-row h-[72px] motion-safe:animate-pulse" />
    ))}
  </div>
);

/** Real data could not be loaded. Never replaced by demonstration data. */
export const LoadError = ({ error, onRetry, retrying = false }: { error: unknown; onRetry: () => void; retrying?: boolean }) => {
  const network = error instanceof GraphQLRequestError && error.kind === "network";
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/10 text-warning ring-1 ring-warning/30">
        <ServerCrash className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="text-lg text-foreground">{network ? "Serveur VulnVerse injoignable" : "Chargement impossible"}</p>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{error instanceof Error ? error.message : "Une erreur inattendue est survenue."}</p>
      <Button variant="outline" disabled={retrying} className="mt-6 rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground" onClick={onRetry}>
        <RotateCw /> {retrying ? "Nouvelle tentative…" : "Réessayer"}
      </Button>
    </div>
  );
};
