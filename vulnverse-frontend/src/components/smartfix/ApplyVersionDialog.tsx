import { useEffect, useState, type MouseEvent } from "react";
import { AlertTriangle, ArrowRight, Wand2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { notifySuccess } from "@/components/projects/notify";
import { useSession } from "@/auth/sessionContext";
import { useForgetCoordinateResults } from "@/hooks/useAnalyses";
import { dependencyKeys, dependencyServerError, useUpdateDependency, type RealDependency } from "@/hooks/useDependencies";
import { listerDependancesProjet, obtenirDependance } from "@/lib/graphql/dependencies";
import { formatCoordinates } from "@/lib/mavenCoordinates";

export type ApplyTarget = { dependency: RealDependency; version: string };

type ApplyVersionDialogProps = {
  target: ApplyTarget | null;
  onOpenChange: (open: boolean) => void;
  onApplied: (dependency: RealDependency, version: string) => void;
};

/**
 * Applies a SmartFix candidate to a saved dependency, only after explicit confirmation, through
 * modifierDependance: same id, same project, same groupId and artifactId, only the version changes.
 * Right before the mutation the dependency is checked again against the backend (still listed under its
 * project, same coordinates as the search). No pom.xml or source code is touched, no analysis is launched.
 */
const ApplyVersionDialog = ({ target: openFor, onOpenChange, onApplied }: ApplyVersionDialogProps) => {
  // Keep showing the last target while the dialog animates out.
  const [target, setTarget] = useState<ApplyTarget | null>(openFor);
  const [serverError, setServerError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const update = useUpdateDependency();
  const forgetResults = useForgetCoordinateResults();
  const queryClient = useQueryClient();
  const userId = useSession().user?.id ?? "";
  const busy = checking || update.isPending;

  useEffect(() => {
    if (openFor) {
      setTarget(openFor);
      setServerError(null);
    }
  }, [openFor]);

  const confirm = async (event: MouseEvent) => {
    // Keep the dialog open until the backend answers.
    event.preventDefault();
    if (!target || busy) return;
    const { dependency, version } = target;
    setServerError(null);
    setChecking(true);
    try {
      const [fresh, listed] = await Promise.all([
        queryClient.fetchQuery({ queryKey: dependencyKeys.detail(userId, dependency.id), queryFn: () => obtenirDependance(dependency.id), staleTime: 0 }),
        queryClient.fetchQuery({ queryKey: dependencyKeys.project(userId, dependency.projetId), queryFn: () => listerDependancesProjet(dependency.projetId), staleTime: 0 }),
      ]);
      const unchanged =
        fresh?.id === dependency.id &&
        listed.some((candidate) => candidate.id === dependency.id) &&
        fresh.groupId === dependency.groupId &&
        fresh.artifactId === dependency.artifactId &&
        fresh.version === dependency.version;
      if (!unchanged) {
        setServerError("Cette dépendance a changé ou n’est plus accessible depuis la recherche : aucune modification n’a été faite. Relancez la recherche de corrections.");
        return;
      }
      const saved = await update.mutateAsync({ id: dependency.id, projetId: dependency.projetId, input: { groupId: dependency.groupId, artifactId: dependency.artifactId, version } });
      // Results obtained for the previous version no longer describe this dependency.
      forgetResults(dependency);
      notifySuccess("Version enregistrée", `${saved.artifactId} passe en ${saved.version} dans ${dependency.projetNom}. Vérifiez la compatibilité avant tout déploiement.`);
      onOpenChange(false);
      onApplied(dependency, saved.version);
    } catch (error) {
      setServerError(dependencyServerError(error).message);
    } finally {
      setChecking(false);
    }
  };

  const next = target ? { ...target.dependency, version: target.version } : null;

  return (
    <AlertDialog open={Boolean(openFor)} onOpenChange={(open) => !busy && onOpenChange(open)}>
      <AlertDialogContent className="vulnverse-theme w-[calc(100%-1.5rem)] max-w-md rounded-2xl border-border bg-card p-6 text-foreground shadow-sm sm:p-7">
        <AlertDialogHeader className="space-y-3 text-left">
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-brand text-white">
            <Wand2 className="size-5" />
          </span>
          <AlertDialogTitle className="text-xl font-semibold leading-snug">
            Mettre à jour <span className="break-all">{target?.dependency.artifactId}</span> ?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>Dans le projet <span className="font-medium text-foreground">{target?.dependency.projetNom}</span>. Seule la version change.</p>
              <div className="flex items-center gap-3 rounded-xl bg-background p-3 ring-1 ring-border">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-muted-foreground">Version actuelle</p>
                  <p className="truncate font-mono text-base text-foreground line-through decoration-danger/60">{target?.dependency.version}</p>
                </div>
                <ArrowRight className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-muted-foreground">Nouvelle version</p>
                  <p className="truncate font-mono text-base font-semibold text-brand">{target?.version}</p>
                </div>
              </div>
              <p className="break-all font-mono text-[11px]">{next ? formatCoordinates(next) : ""}</p>
              <p className="flex gap-2 text-warning">
                <AlertTriangle className="mt-0.5 size-4 flex-none" aria-hidden="true" />
                <span>Vérifiez la compatibilité dans votre projet Maven : SmartFix ne garantit ni la sécurité ni la compatibilité.</span>
              </p>
              <p className="text-xs">Seule la donnée enregistrée dans VulnVerse change, pas votre pom.xml. Les analyses précédentes restent dans l’historique mais ne correspondront plus à la configuration actuelle.</p>
              {serverError && <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-foreground ring-1 ring-danger/30">{serverError}</p>}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2 gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={busy} className="mt-0 h-10 rounded-xl border-transparent bg-muted hover:bg-[hsl(var(--vv-control-active))] hover:text-foreground">Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy} className="h-10 rounded-xl bg-brand text-brand-foreground hover:bg-brand/90">
            {busy ? "Vérification…" : "Utiliser cette version"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ApplyVersionDialog;
