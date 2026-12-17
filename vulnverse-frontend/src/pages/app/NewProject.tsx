import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, Loader2 } from "lucide-react";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import ProjectFormFields from "@/components/projects/ProjectFormFields";
import { notifySuccess } from "@/components/projects/notify";
import { projectErrorMessage, toProjetInput, useCreateProject, validateProjectForm, type ProjectFormErrors, type ProjectFormValues } from "@/hooks/useProjects";

/**
 * "Nouveau projet" on the Smart Home template's page pattern (app/(dashboard)/security and profile): one section card
 * `rounded-2xl bg-card p-6 md:p-8 shadow-sm ring-1 ring-border`, an h1 `text-2xl font-semibold` and a muted
 * subtitle `mt-2`, then the content at `mt-6`. The form follows the template's only form, app/(auth)/signup: muted
 * labels above `h-10 rounded-md bg-background ring-1 ring-border` fields, a `h-10 rounded-md bg-brand` button and
 * a `text-sm text-brand` link. creerProjet: name required, description optional; opens the POM import on success.
 */
const NewProject = () => {
  const navigate = useNavigate();
  const [values, setValues] = useState<ProjectFormValues>({ name: "", description: "" });
  const [errors, setErrors] = useState<ProjectFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const create = useCreateProject();

  const handleChange = (field: keyof ProjectFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (create.isPending) return;
    const found = validateProjectForm(values);
    if (Object.keys(found).length) {
      setErrors(found);
      document.getElementById("new-project-name")?.focus();
      return;
    }
    try {
      const project = await create.mutateAsync(toProjetInput(values));
      notifySuccess("Projet créé", `${project.nom} a été ajouté à vos projets.`);
      navigate(appRoutes.projectPom(project.id));
    } catch (error) {
      setServerError(projectErrorMessage(error));
    }
  };

  return (
    <motion.section {...reveal(0)} aria-labelledby="new-project-title" className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border md:p-8">
      <h1 id="new-project-title" className="text-balance text-2xl font-semibold text-foreground">Nouveau projet</h1>
      <p className="mt-2 text-muted-foreground">Donnez un nom à votre projet ; vous importerez son pom.xml à l’étape suivante.</p>

      <form noValidate onSubmit={handleSubmit} aria-busy={create.isPending} className="mt-6 grid max-w-xl gap-4">
        <ProjectFormFields idPrefix="new-project" variant="template" values={values} errors={errors} onChange={handleChange} autoFocus disabled={create.isPending} />
        {serverError && (
          <p role="alert" className="flex gap-2 rounded-md bg-background px-3 py-2.5 text-sm text-foreground ring-1 ring-danger/50">
            <AlertTriangle className="mt-0.5 size-4 flex-none text-danger" aria-hidden="true" />
            {serverError}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={create.isPending}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand px-5 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-70"
          >
            {create.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {create.isPending ? "Création…" : "Créer et continuer"}
          </button>
          <Link to={appRoutes.projects} className="rounded text-sm text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Annuler
          </Link>
        </div>
      </form>
    </motion.section>
  );
};

export default NewProject;
