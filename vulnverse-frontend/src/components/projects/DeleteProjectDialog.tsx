import { useEffect, useState, type MouseEvent } from "react";
import { AlertTriangle } from "lucide-react";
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
import { projectErrorMessage, useDeleteProject } from "@/hooks/useProjects";
import type { Projet } from "@/lib/graphql/projects";
import { cn } from "@/lib/utils";
import { notifySuccess } from "./notify";

type DeleteProjectDialogProps = {
  project: Projet | null;
  onOpenChange: (open: boolean) => void;
  /** Called once the backend confirmed the deletion, e.g. to leave the deleted project's page. */
  onDeleted?: () => void;
};

/** supprimerProjet, only after explicit confirmation (focus starts on "Annuler"). */
const DeleteProjectDialog = ({ project: openFor, onOpenChange, onDeleted }: DeleteProjectDialogProps) => {
  // Keep showing the last project while the dialog animates out (openFor is already null then).
  const [project, setProject] = useState<Projet | null>(openFor);
  const [serverError, setServerError] = useState<string | null>(null);
  const remove = useDeleteProject();

  useEffect(() => {
    if (openFor) {
      setProject(openFor);
      setServerError(null);
    }
  }, [openFor]);

  const confirm = async (event: MouseEvent) => {
    // Keep the dialog open until the backend answers.
    event.preventDefault();
    if (!project || remove.isPending) return;
    try {
      await remove.mutateAsync(project.id);
      notifySuccess("Projet supprimé", `${project.nom} a été supprimé de votre compte.`);
      onOpenChange(false);
      onDeleted?.();
      remove.forget(project.id);
    } catch (error) {
      setServerError(projectErrorMessage(error));
    }
  };

  return (
    <AlertDialog open={Boolean(openFor)} onOpenChange={(open) => !remove.isPending && onOpenChange(open)}>
      <AlertDialogContent className="vulnverse-theme w-[calc(100%-1.5rem)] max-w-md rounded-2xl border-border bg-card p-6 text-foreground shadow-sm sm:p-7">
        <AlertDialogHeader>
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-danger/15 text-danger ring-1 ring-danger/30">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <AlertDialogTitle className="break-words text-xl font-semibold">Supprimer {project?.nom} ?</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2 leading-relaxed">
            <span className="block">
              Cette action supprime définitivement le projet <span className="break-all font-mono text-foreground">{project?.nom}</span> de votre compte VulnVerse. Ses dépendances enregistrées sont supprimées avec lui.
            </span>
            {serverError && <span role="alert" className="block rounded-xl border border-danger/40 bg-danger/5 px-3 py-2 text-foreground">{serverError}</span>}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4 gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={remove.isPending} className="mt-0 rounded-xl border-transparent vv-control vv-control-hover hover:text-foreground">Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={remove.isPending} className={cn(buttonVariants({ variant: "destructive" }), "rounded-xl")}>
            {remove.isPending ? "Suppression…" : "Supprimer le projet"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default DeleteProjectDialog;
