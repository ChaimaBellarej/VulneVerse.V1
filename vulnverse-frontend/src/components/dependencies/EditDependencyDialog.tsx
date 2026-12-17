import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notifySuccess } from "@/components/projects/notify";
import { dependencyServerError, useUpdateDependency, type RealDependency } from "@/hooks/useDependencies";
import { useForgetCoordinateResults } from "@/hooks/useAnalyses";
import { trimCoordinates, validateDependencyInput, type DependencyFieldErrors } from "@/lib/mavenCoordinates";
import type { DependencyInput } from "@/types/vulnverse";
import DependencyFormFields, { CoordinatesPreview } from "./DependencyFormFields";

type EditDependencyDialogProps = {
  dependency: RealDependency | null;
  onOpenChange: (open: boolean) => void;
};

const fieldOrder = ["groupId", "artifactId", "version"] as const;

/** modifierDependance: new coordinates; the id and the owning project are kept by the backend. */
const EditDependencyDialog = ({ dependency, onOpenChange }: EditDependencyDialogProps) => {
  const [values, setValues] = useState<DependencyInput>({ groupId: "", artifactId: "", version: "" });
  const [errors, setErrors] = useState<DependencyFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const update = useUpdateDependency();
  const forgetResults = useForgetCoordinateResults();

  // Prefill each time a dependency is opened; closing without saving changes nothing.
  useEffect(() => {
    if (dependency) {
      setValues({ groupId: dependency.groupId, artifactId: dependency.artifactId, version: dependency.version });
      setErrors({});
      setServerError(null);
    }
  }, [dependency]);

  const handleChange = (field: keyof DependencyInput, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!dependency || update.isPending) return;
    const found = validateDependencyInput(values);
    const firstInvalid = fieldOrder.find((field) => found[field]);
    if (firstInvalid) {
      setErrors(found);
      document.getElementById(`edit-dependency-${firstInvalid}`)?.focus();
      return;
    }
    try {
      const saved = await update.mutateAsync({ id: dependency.id, projetId: dependency.projetId, input: trimCoordinates(values) });
      // Analysis and SmartFix results of the previous coordinates no longer describe this dependency.
      if (saved.groupId !== dependency.groupId || saved.artifactId !== dependency.artifactId || saved.version !== dependency.version) forgetResults(dependency);
      notifySuccess("Dépendance modifiée", `${saved.artifactId} ${saved.version} a été enregistrée dans ${dependency.projetNom}.`);
      onOpenChange(false);
    } catch (error) {
      const { field, message } = dependencyServerError(error);
      if (field) setErrors({ [field]: message });
      else setServerError(message);
    }
  };

  const trimmed = trimCoordinates(values);
  const changed =
    dependency !== null && (trimmed.groupId !== dependency.groupId || trimmed.artifactId !== dependency.artifactId || trimmed.version !== dependency.version);

  return (
    <Dialog open={Boolean(dependency)} onOpenChange={(open) => !update.isPending && onOpenChange(open)}>
      <DialogContent className="vulnverse-theme max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-[24px] border-border bg-card p-6 text-foreground sm:p-8 [&>button:last-child]:hidden">
        <form noValidate onSubmit={handleSubmit} aria-busy={update.isPending}>
          <DialogHeader className="mb-6">
            <DialogTitle className="text-xl font-medium">Modifier la dépendance</DialogTitle>
            <DialogDescription>
              Projet <span className="break-all font-mono text-foreground">{dependency?.projetNom}</span> · la dépendance garde son identifiant et reste rattachée à ce projet.
            </DialogDescription>
          </DialogHeader>
          <fieldset disabled={update.isPending}>
            <DependencyFormFields idPrefix="edit-dependency" values={values} errors={errors} onChange={handleChange} autoFocus />
          </fieldset>
          <div className="mt-5">
            <CoordinatesPreview values={values} />
          </div>
          {changed && (
            <p role="status" className="mt-3 flex gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 flex-none text-accent" aria-hidden="true" />
              Les analyses ne sont pas enregistrées : ces nouvelles coordonnées n’auront aucun résultat tant qu’une analyse réelle n’aura pas été lancée.
            </p>
          )}
          {serverError && (
            <p role="alert" className="mt-4 flex gap-2 rounded-xl border border-accent/40 bg-accent/5 px-4 py-3 text-sm text-foreground">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-accent" aria-hidden="true" />
              {serverError}
            </p>
          )}
          <DialogFooter className="mt-8 gap-2 sm:space-x-0">
            <Button type="button" variant="outline" disabled={update.isPending} className="rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="lime" className="rounded-[9px]" disabled={update.isPending}>{update.isPending ? "Enregistrement…" : "Enregistrer"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditDependencyDialog;
