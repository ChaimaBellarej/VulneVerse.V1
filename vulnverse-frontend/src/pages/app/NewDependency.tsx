import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import NotFoundState from "@/components/app/NotFoundState";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import DependencyFormFields, { CoordinatesPreview } from "@/components/dependencies/DependencyFormFields";
import { notifySuccess } from "@/components/projects/notify";
import { dependencyServerError, useAddDependency } from "@/hooks/useDependencies";
import { useProjectDetail } from "@/hooks/useProjects";
import { trimCoordinates, validateDependencyInput, type DependencyFieldErrors } from "@/lib/mavenCoordinates";
import type { DependencyInput } from "@/types/vulnverse";

/** Where the three values come from in a pom.xml, with the matching parts highlighted. */

/**
 * ajouterDependance: adds a dependency to the real project of the route (checked by obtenirProjet,
 * then by the backend, which also verifies that the project belongs to the signed-in account).
 */
const NewDependency = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const projectQuery = useProjectDetail(projectId);
  const add = useAddDependency();
  const [values, setValues] = useState<DependencyInput>({ groupId: "", artifactId: "", version: "" });
  const [errors, setErrors] = useState<DependencyFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  if (projectQuery.isPending) return <div className="app-panel p-5 sm:p-7"><LoadingRows label="Chargement du projet…" rows={2} /></div>;
  if (projectQuery.isError) return <div className="app-panel"><LoadError error={projectQuery.error} onRetry={() => void projectQuery.refetch()} retrying={projectQuery.isFetching} /></div>;
  const project = projectQuery.data;
  if (!project || !projectId) {
    return (
      <NotFoundState title="Projet introuvable" backTo={appRoutes.projects} backLabel="Retour à mes projets">
        Impossible d’ajouter une dépendance : aucun de vos projets ne correspond à l’identifiant <span className="break-all font-mono text-foreground">{projectId}</span>.
      </NotFoundState>
    );
  }
  const projectUrl = appRoutes.project(project.id);

  const handleChange = (field: keyof DependencyInput, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (add.isPending) return;
    const found = validateDependencyInput(values);
    const firstInvalid = (["groupId", "artifactId", "version"] as const).find((field) => found[field]);
    if (firstInvalid) {
      setErrors(found);
      document.getElementById(`new-dependency-${firstInvalid}`)?.focus();
      return;
    }
    try {
      const dependency = await add.mutateAsync({ projetId: project.id, input: trimCoordinates(values) });
      notifySuccess("Dépendance ajoutée", `${dependency.artifactId} ${dependency.version} a été ajoutée à ${project.nom}.`);
      navigate(projectUrl);
    } catch (error) {
      const { field, message } = dependencyServerError(error);
      if (field) {
        setErrors({ [field]: message });
        window.setTimeout(() => document.getElementById(`new-dependency-${field}`)?.focus(), 0);
      } else {
        setServerError(message);
      }
    }
  };

  return (
    <div className="space-y-5">
      <motion.div {...reveal(0)}>
        <Button asChild variant="ghost" size="sm" className="-ml-3 rounded-xl text-muted-foreground hover:bg-muted/60 hover:text-foreground">
          <Link to={projectUrl}><ArrowLeft /> Retour au projet</Link>
        </Button>
      </motion.div>
      <motion.header {...reveal(1)} className="max-w-2xl">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.01em] text-foreground sm:text-[26px]">Ajouter une dépendance</h1>
        <p className="mt-1 text-[13.5px] text-foreground/80 sm:text-[14px]">
          Au projet <span className="break-all font-mono text-foreground">{project.nom}</span>.
        </p>
      </motion.header>

      <div>
        <motion.section {...reveal(2)} aria-labelledby="new-dependency-form" className="mx-auto w-full max-w-xl rounded-[22px] border border-border/60 bg-card p-5 sm:p-7">
          <h2 id="new-dependency-form" className="mb-1 text-base font-medium text-foreground">Coordonnées Maven</h2>
          <p className="mb-5 text-[12.5px] text-muted-foreground">Recopiez-les depuis un bloc <span className="font-mono">&lt;dependency&gt;</span> du pom.xml.</p>
          <form noValidate onSubmit={handleSubmit} aria-busy={add.isPending}>
            <fieldset disabled={add.isPending}>
              <DependencyFormFields idPrefix="new-dependency" values={values} errors={errors} onChange={handleChange} autoFocus />
            </fieldset>
            <div className="mt-5">
              <CoordinatesPreview values={values} id="new-dependency-preview" />
            </div>
            {serverError && (
              <p role="alert" className="mt-5 flex gap-2 rounded-xl border border-accent/40 bg-accent/5 px-4 py-3 text-sm text-foreground">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-accent" aria-hidden="true" />
                {serverError}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="h-10 rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground">
                <Link to={projectUrl}>Annuler</Link>
              </Button>
              <Button type="submit" variant="lime" className="h-10 rounded-[9px]" disabled={add.isPending}>{add.isPending ? "Ajout…" : "Ajouter la dépendance"}</Button>
            </div>
          </form>
        </motion.section>

      </div>
    </div>
  );
};

export default NewDependency;
