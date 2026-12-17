import { useEffect, useState, type MouseEvent } from "react";
import { Trash2 } from "lucide-react";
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
import { buttonVariants } from "@/components/ui/button";
import { notifySuccess } from "@/components/projects/notify";
import { dependencyServerError, useDeleteDependency, type RealDependency } from "@/hooks/useDependencies";
import { useForgetCoordinateResults } from "@/hooks/useAnalyses";
import { formatCoordinates } from "@/lib/mavenCoordinates";
import { cn } from "@/lib/utils";

type DeleteDependencyDialogProps = {
  dependency: RealDependency | null;
  onOpenChange: (open: boolean) => void;
  /** Called once the backend confirmed the deletion, e.g. to leave the deleted dependency's page. */
  onDeleted?: () => void;
};

/** supprimerDependance after explicit confirmation (focus starts on "Annuler"); the project is never touched. */
const DeleteDependencyDialog = ({ dependency: openFor, onOpenChange, onDeleted }: DeleteDependencyDialogProps) => {
  // Keep showing the last dependency while the dialog animates out.
  const [dependency, setDependency] = useState<RealDependency | null>(openFor);
  const [serverError, setServerError] = useState<string | null>(null);
  const remove = useDeleteDependency();
  const forgetResults = useForgetCoordinateResults();

  useEffect(() => {
    if (openFor) {
      setDependency(openFor);
      setServerError(null);
    }
  }, [openFor]);

  const confirm = async (event: MouseEvent) => {
    // Keep the dialog open until the backend answers.
    event.preventDefault();
    if (!dependency || remove.isPending) return;
    try {
      await remove.mutateAsync({ id: dependency.id, projetId: dependency.projetId });
      notifySuccess("Dépendance supprimée", `${dependency.artifactId} ${dependency.version} a été retirée de ${dependency.projetNom}.`);
      onOpenChange(false);
      onDeleted?.();
      remove.forget(dependency.id);
      forgetResults(dependency);
    } catch (error) {
      setServerError(dependencyServerError(error).message);
    }
  };

  return (
    <AlertDialog open={Boolean(openFor)} onOpenChange={(open) => !remove.isPending && onOpenChange(open)}>
      <AlertDialogContent className="vulnverse-theme w-[calc(100%-1.5rem)] max-w-md rounded-[24px] border-border bg-card p-6 text-foreground sm:p-8">
        <AlertDialogHeader>
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/30">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <AlertDialogTitle className="text-xl font-medium leading-snug">
            Supprimer <span className="break-all font-mono">{dependency?.artifactId} {dependency?.version}</span> du projet <span className="break-all font-mono">{dependency?.projetNom}</span> ?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <span className="block break-all rounded-xl border border-border bg-background/60 px-3 py-2 font-mono text-[12px] text-foreground">
                {dependency ? formatCoordinates(dependency) : ""}
              </span>
              <span className="block">Seule cette dépendance est supprimée. Le projet et ses autres dépendances sont conservés.</span>
              {serverError && <span role="alert" className="block rounded-xl border border-accent/40 bg-accent/5 px-3 py-2 text-foreground">{serverError}</span>}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4 gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={remove.isPending} className="mt-0 rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground">Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={remove.isPending} className={cn(buttonVariants({ variant: "lime" }), "rounded-xl")}>
            {remove.isPending ? "Suppression…" : "Supprimer"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default DeleteDependencyDialog;
