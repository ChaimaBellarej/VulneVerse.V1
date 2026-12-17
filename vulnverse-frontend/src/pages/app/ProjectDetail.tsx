import ProjectSteps from "@/components/app/ProjectSteps";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Box, FileCode2, Pencil, Plus, ScanLine, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import NotFoundState from "@/components/app/NotFoundState";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { appRoutes } from "@/components/app/navigation";
import DeleteDependencyDialog from "@/components/dependencies/DeleteDependencyDialog";
import DependencyRowActions from "@/components/dependencies/DependencyRowActions";
import EditDependencyDialog from "@/components/dependencies/EditDependencyDialog";
import { useProjectDependencies, type RealDependency } from "@/hooks/useDependencies";
import { formatDate, reveal } from "@/components/app/motion";
import DeleteProjectDialog from "@/components/projects/DeleteProjectDialog";
import EditProjectDialog from "@/components/projects/EditProjectDialog";
import { useProjectDetail } from "@/hooks/useProjects";
import { formatAnalysisTime, isProjectAnalysisCurrent, useStoredProjectAnalysis } from "@/hooks/useAnalyses";
import { cn } from "@/lib/utils";

const outlineButton = "rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground hover:bg-muted hover:text-foreground";

/**
 * A real project of the signed-in user (obtenirProjet, modifierProjet, supprimerProjet) with its real
 * dependencies (listerDependancesProjet). Analyses are not stored by the backend: no result is invented.
 */
const ProjectDetail = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { data: project, isPending, isError, error, refetch, isFetching } = useProjectDetail(projectId);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const dependenciesQuery = useProjectDependencies(projectId, project?.nom ?? "");
  // Temporary analysis of this session, shown only while it still matches the project's dependencies.
  const storedAnalysis = useStoredProjectAnalysis(projectId).latest;
  const analysis = storedAnalysis && isProjectAnalysisCurrent(storedAnalysis, dependenciesQuery.data) ? storedAnalysis : null;
  const [editingDependency, setEditingDependency] = useState<RealDependency | null>(null);
  const [deletingDependency, setDeletingDependency] = useState<RealDependency | null>(null);

  const back = (
    <motion.div {...reveal(0)}>
      <Button asChild variant="ghost" size="sm" className="-ml-3 rounded-xl text-muted-foreground hover:bg-muted/60 hover:text-foreground">
        <Link to={appRoutes.projects}><ArrowLeft /> Mes projets</Link>
      </Button>
    </motion.div>
  );

  if (isPending) {
    return (
      <div className="space-y-5">
        {back}
        <div className="app-panel p-5 sm:p-7"><LoadingRows label="Chargement du projet…" rows={2} /></div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="space-y-6">
        {back}
        <div className="app-panel"><LoadError error={error} onRetry={() => void refetch()} retrying={isFetching} /></div>
      </div>
    );
  }
  if (!project) {
    // Same answer whether the id does not exist or belongs to another account.
    return (
      <NotFoundState title="Projet introuvable" backTo={appRoutes.projects} backLabel="Retour à mes projets">
        Aucun de vos projets ne correspond à l’identifiant <span className="break-all font-mono text-foreground">{projectId}</span>. Il a peut-être été supprimé.
      </NotFoundState>
    );
  }

  const dependencies = dependenciesQuery.data;
  const label = (dependency: RealDependency) => `${dependency.artifactId} ${dependency.version}`;
  // One primary action, chosen by the project's state.
  const primary = !dependencies
    ? null
    : dependencies.length === 0
      ? { to: appRoutes.projectPom(project.id), label: "Importer le pom.xml", icon: FileCode2 }
      : analysis
        ? { to: appRoutes.projectAnalysis(project.id), label: "Voir les résultats", icon: ScanLine }
        : { to: appRoutes.projectAnalysis(project.id), label: "Analyser", icon: ScanLine };
  const vulnerabilityCount = analysis?.result.nombreVulnerabilitesTotal ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {back}
        <ProjectSteps current={1} hasProject hasDependencies={Boolean(dependencies?.length)} hasAnalysis={Boolean(analysis)} />
      </div>

      <motion.header {...reveal(1)} className="rounded-[22px] border border-border/60 bg-card p-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl">
            <h1 className="break-all font-mono text-[21px] font-semibold leading-tight text-foreground sm:text-[23px]">{project.nom}</h1>
            {project.description && <p className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-relaxed text-muted-foreground">{project.description}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-foreground/70">
              <span>{dependencies ? `${dependencies.length} dépendance${dependencies.length > 1 ? "s" : ""}` : "—"}</span>
              <span aria-hidden="true" className="text-foreground/30">·</span>
              <span>Créé le {formatDate(project.dateCreation)}</span>
              <span aria-hidden="true" className="text-foreground/30">·</span>
              {analysis ? (
                <span>
                  Analysé à {formatAnalysisTime(analysis.analysedAt)} ·{" "}
                  <span className={vulnerabilityCount ? "text-accent" : undefined}>{vulnerabilityCount} vulnérabilité{vulnerabilityCount > 1 ? "s" : ""}</span>
                </span>
              ) : (
                <span>Aucune analyse</span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="icon" className={cn(outlineButton, "h-10 w-10")} onClick={() => setEditing(true)} aria-label="Modifier le projet" title="Modifier"><Pencil /></Button>
            <Button variant="outline" size="icon" className={cn(outlineButton, "h-10 w-10 hover:bg-accent/10 hover:text-accent")} onClick={() => setDeleting(true)} aria-label="Supprimer le projet" title="Supprimer"><Trash2 /></Button>
            {primary && (
              <Button asChild variant="lime" className="h-10 rounded-[9px]">
                <Link to={primary.to}><primary.icon /> {primary.label}</Link>
              </Button>
            )}
          </div>
        </div>
      </motion.header>

      <motion.section {...reveal(2)} aria-labelledby="project-dependencies" className="rounded-[22px] border border-border/60 bg-card p-4 sm:px-[18px]">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="project-dependencies" className="text-[15px] font-medium text-foreground">Dépendances</h2>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className={cn(outlineButton, "h-9 text-[13px]")}>
              <Link to={appRoutes.projectPom(project.id)}><FileCode2 /> Importer un POM</Link>
            </Button>
            <Button asChild variant="outline" className={cn(outlineButton, "h-9 text-[13px]")}>
              <Link to={appRoutes.projectNewDependency(project.id)}><Plus /> Ajouter une dépendance</Link>
            </Button>
          </div>
        </div>

        {dependenciesQuery.isPending ? (
          <LoadingRows label="Chargement des dépendances…" rows={2} />
        ) : dependenciesQuery.isError ? (
          <LoadError error={dependenciesQuery.error} onRetry={() => void dependenciesQuery.refetch()} retrying={dependenciesQuery.isFetching} />
        ) : !dependencies || dependencies.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-4 py-8 text-center">
            <Box className="mb-3 h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-[14px] text-foreground">Aucune dépendance</p>
            <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">Importez le pom.xml du projet pour les ajouter.</p>
          </div>
        ) : (
          <>
            <div className="relative hidden overflow-x-auto sm:block">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th scope="col">Dépendance</th>
                    <th scope="col">Version</th>
                    <th scope="col" className="w-[130px]"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {dependencies.map((dependency) => (
                    <tr key={dependency.id}>
                      <td className="max-w-[520px]">
                        <Link to={appRoutes.projectDependency(project.id, dependency.id)} className="block min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <span className="block truncate font-mono text-[12.5px] text-foreground hover:text-accent">{dependency.artifactId}</span>
                          <span className="block truncate font-mono text-[11px] text-foreground/55" title={dependency.groupId}>{dependency.groupId}</span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap font-mono text-[12.5px] font-semibold">{dependency.version}</td>
                      <td>
                        <DependencyRowActions<RealDependency> dependency={dependency} viewTo={appRoutes.projectDependency(project.id, dependency.id)} label={label(dependency)} onEdit={setEditingDependency} onDelete={setDeletingDependency} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-2 sm:hidden">
              {dependencies.map((dependency) => (
                <li key={dependency.id} className="app-row flex items-center justify-between gap-3 p-3">
                  <Link to={appRoutes.projectDependency(project.id, dependency.id)} className="min-w-0">
                    <span className="block break-all font-mono text-[13px] text-foreground">{dependency.artifactId} <span className="text-muted-foreground">{dependency.version}</span></span>
                    <span className="mt-0.5 block break-all font-mono text-[11px] text-muted-foreground">{dependency.groupId}</span>
                  </Link>
                  <DependencyRowActions<RealDependency> dependency={dependency} viewTo={appRoutes.projectDependency(project.id, dependency.id)} label={label(dependency)} onEdit={setEditingDependency} onDelete={setDeletingDependency} />
                </li>
              ))}
            </ul>
          </>
        )}
      </motion.section>

      <EditDependencyDialog dependency={editingDependency} onOpenChange={(open) => !open && setEditingDependency(null)} />
      <DeleteDependencyDialog dependency={deletingDependency} onOpenChange={(open) => !open && setDeletingDependency(null)} />
      <EditProjectDialog project={editing ? project : null} onOpenChange={setEditing} />
      <DeleteProjectDialog project={deleting ? project : null} onOpenChange={setDeleting} onDeleted={() => navigate(appRoutes.projects, { replace: true })} />
    </div>
  );
};

export default ProjectDetail;
