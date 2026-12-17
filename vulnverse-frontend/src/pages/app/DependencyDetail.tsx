import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, CircleDashed, GitBranch, PackageSearch, Pencil, ScanLine, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import NotFoundState from "@/components/app/NotFoundState";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import DeleteDependencyDialog from "@/components/dependencies/DeleteDependencyDialog";
import EditDependencyDialog from "@/components/dependencies/EditDependencyDialog";
import { useDependencyDetail, useProjectDependencies, type RealDependency } from "@/hooks/useDependencies";
import { useProjectDetail } from "@/hooks/useProjects";
import { formatCoordinates } from "@/lib/mavenCoordinates";
import { cn } from "@/lib/utils";

const outlineButton = "rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground hover:bg-muted hover:text-foreground";

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</dt>
    <dd className="mt-1 break-all text-sm text-foreground">{children}</dd>
  </div>
);

/**
 * A real dependency (obtenirDependance), shown only under the real project it belongs to:
 * it must also appear in listerDependancesProjet for the project of the route.
 * Analyses are not stored by the backend, so no security result is shown (never demo results).
 */
const DependencyDetail = () => {
  const { projectId, dependencyId } = useParams();
  const navigate = useNavigate();
  const projectQuery = useProjectDetail(projectId);
  const listQuery = useProjectDependencies(projectId, projectQuery.data?.nom ?? "");
  const detailQuery = useDependencyDetail(dependencyId);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const project = projectQuery.data;
  // "Réessayer" restarts every failed request of the page, not only the one whose error is shown.
  const retryFailed = () => [projectQuery, listQuery, detailQuery].filter((query) => query.isError).forEach((query) => void query.refetch());
  const retryPanel = (query: { error: unknown; isFetching: boolean }) => (
    <div className="app-panel"><LoadError error={query.error} onRetry={retryFailed} retrying={query.isFetching} /></div>
  );
  // The project is checked first: an unknown project is "introuvable", not a loading failure.
  if (projectQuery.isError) return retryPanel(projectQuery);
  if (projectQuery.isPending) return <div className="app-panel p-5 sm:p-7"><LoadingRows label="Chargement de la dépendance…" rows={2} /></div>;
  if (!project) {
    return (
      <NotFoundState title="Projet introuvable" backTo={appRoutes.projects} backLabel="Retour à mes projets">
        Aucun de vos projets ne correspond à l’identifiant <span className="break-all font-mono text-foreground">{projectId}</span>.
      </NotFoundState>
    );
  }
  if (listQuery.isError) return retryPanel(listQuery);
  if (detailQuery.isError) return retryPanel(detailQuery);
  if (listQuery.isPending || detailQuery.isPending) return <div className="app-panel p-5 sm:p-7"><LoadingRows label="Chargement de la dépendance…" rows={2} /></div>;

  const projectUrl = appRoutes.project(project.id);
  const listed = listQuery.data?.some((candidate) => candidate.id === dependencyId);
  const fresh = detailQuery.data;
  if (!fresh?.id || !listed) {
    // Same answer whether it does not exist, belongs to another project or to another account.
    return (
      <NotFoundState title="Dépendance introuvable" icon={PackageSearch} backTo={projectUrl} backLabel="Retour au projet">
        Aucune dépendance <span className="break-all font-mono text-foreground">{dependencyId}</span> n’existe dans le projet <span className="break-all font-mono text-foreground">{project.nom}</span>. Elle a peut-être été supprimée.
      </NotFoundState>
    );
  }
  const dependency: RealDependency = { id: fresh.id, groupId: fresh.groupId, artifactId: fresh.artifactId, version: fresh.version, projetId: project.id, projetNom: project.nom };

  return (
    <div className="space-y-5">
      <motion.div {...reveal(0)}>
        <Button asChild variant="ghost" size="sm" className="-ml-3 rounded-xl text-muted-foreground hover:bg-muted/60 hover:text-foreground">
          <Link to={projectUrl}><ArrowLeft /> Retour au projet</Link>
        </Button>
      </motion.div>

      <motion.header {...reveal(1)} className="rounded-[22px] border border-border/60 bg-card p-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-accent">DÉPENDANCE MAVEN</span>
            </div>
            <h1 className="break-all font-mono text-[21px] font-semibold leading-tight text-foreground sm:text-[23px]">
              {dependency.artifactId} <span className="text-muted-foreground">{dependency.version}</span>
            </h1>
            <p className="mt-3 break-all rounded-xl border border-border bg-background/60 px-3 py-2 font-mono text-[13px] text-foreground">{formatCoordinates(dependency)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className={outlineButton} onClick={() => setEditing(true)}><Pencil /> Modifier</Button>
            <Button variant="outline" className={cn(outlineButton, "hover:border-accent/50 hover:bg-accent/10 hover:text-accent")} onClick={() => setDeleting(true)}><Trash2 /> Supprimer</Button>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-border/70 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="groupId"><span className="font-mono text-[13px]">{dependency.groupId}</span></Field>
          <Field label="artifactId"><span className="font-mono text-[13px]">{dependency.artifactId}</span></Field>
          <Field label="Version"><span className="font-mono text-[13px]">{dependency.version}</span></Field>
          <Field label="Projet">
            <Link to={projectUrl} className="font-mono text-[13px] underline-offset-4 hover:text-accent hover:underline">{project.nom}</Link>
          </Field>
        </dl>
      </motion.header>

      <motion.section {...reveal(2)} aria-labelledby="dependency-analysis" className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-border/60 bg-card px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <CircleDashed className="mt-0.5 h-5 w-5 flex-none text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0">
            <h2 id="dependency-analysis" className="text-[14px] text-foreground">Aucune analyse pour cette version</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">Sans analyse, elle ne doit pas être considérée comme sûre.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className={cn(outlineButton, "h-10")}>
            <Link to={appRoutes.smartfixForDependency(project.id, dependency.id)}><GitBranch /> Rechercher des corrections</Link>
          </Button>
          <Button asChild variant="lime" className="h-10 rounded-[9px]">
            <Link to={appRoutes.analysesDependencyFor(dependency, { projectId: project.id, dependencyId: dependency.id })}><ScanLine /> Analyser</Link>
          </Button>
        </div>
      </motion.section>

      <EditDependencyDialog dependency={editing ? dependency : null} onOpenChange={setEditing} />
      <DeleteDependencyDialog dependency={deleting ? dependency : null} onOpenChange={setDeleting} onDeleted={() => navigate(projectUrl, { replace: true })} />
    </div>
  );
};

export default DependencyDetail;
