import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { projectErrorMessage, toProjetInput, useUpdateProject, validateProjectForm, type ProjectFormErrors, type ProjectFormValues } from "@/hooks/useProjects";
import type { Projet } from "@/lib/graphql/projects";
import ProjectFormFields from "./ProjectFormFields";
import { notifySuccess } from "./notify";

type EditProjectDialogProps = { project: Projet | null; onOpenChange: (open: boolean) => void };

/** modifierProjet: name and description only; the id and creation date are kept by the backend. */
const EditProjectDialog = ({ project, onOpenChange }: EditProjectDialogProps) => {
  const [values, setValues] = useState<ProjectFormValues>({ name: "", description: "" });
  const [errors, setErrors] = useState<ProjectFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const update = useUpdateProject();

  // Prefill each time a project is opened; closing without saving changes nothing.
  useEffect(() => {
    if (project) {
      setValues({ name: project.nom, description: project.description ?? "" });
      setErrors({});
      setServerError(null);
    }
  }, [project]);

  const handleChange = (field: keyof ProjectFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!project || update.isPending) return;
    const found = validateProjectForm(values);
    if (Object.keys(found).length) {
      setErrors(found);
      document.getElementById("edit-project-name")?.focus();
      return;
    }
    try {
      const saved = await update.mutateAsync({ id: project.id, input: toProjetInput(values) });
      notifySuccess("Projet modifié", `${saved.nom} a été enregistré.`);
      onOpenChange(false);
    } catch (error) {
      setServerError(projectErrorMessage(error));
    }
  };

  return (
    <Dialog open={Boolean(project)} onOpenChange={(open) => !update.isPending && onOpenChange(open)}>
      <DialogContent className="vulnverse-theme w-[calc(100%-1.5rem)] max-w-lg rounded-2xl border-border bg-card p-6 text-foreground shadow-sm sm:p-7 [&>button:last-child]:hidden">
        <form noValidate onSubmit={handleSubmit} aria-busy={update.isPending}>
          <DialogHeader className="mb-6">
            <DialogTitle className="text-xl font-semibold">Modifier le projet</DialogTitle>
            <DialogDescription>Seuls le nom et la description changent. L’identifiant et la date de création sont conservés.</DialogDescription>
          </DialogHeader>
          <ProjectFormFields idPrefix="edit-project" values={values} errors={errors} onChange={handleChange} autoFocus disabled={update.isPending} />
          {serverError && (
            <p role="alert" className="mt-5 flex gap-2 rounded-xl border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-foreground">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-danger" aria-hidden="true" />
              {serverError}
            </p>
          )}
          <DialogFooter className="mt-8 gap-2 sm:space-x-0">
            <Button type="button" variant="outline" disabled={update.isPending} className="rounded-xl border-transparent vv-control vv-control-hover hover:text-foreground" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="lime" className="rounded-xl" disabled={update.isPending}>{update.isPending ? "Enregistrement…" : "Enregistrer"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditProjectDialog;
