import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Box, FolderGit2, FolderPlus, GitBranch, PackageSearch, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DependencyStatusBadge } from "@/components/app/StatusBadge";
import { RingGauge } from "@/components/app/charts";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import { StatCell } from "@/components/analysis/AnalysisParts";
import { formatAnalysisTime, isProjectAnalysisCurrent, outcomeOf, useStoredDependencyAnalyses, latestPerProject, useStoredProjectAnalyses, type StoredProjectAnalysis } from "@/hooks/useAnalyses";
import { useAllDependencies } from "@/hooks/useDependencies";
import { formatCoordinates } from "@/lib/mavenCoordinates";

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

/**
 * Entry point of the real analyses: launch a dependency or project analysis, and review the results
 * from applicable project reports and individual searches.
 */
const AnalysisCenter = () => {
  const navigate = useNavigate();
  const { projects, data: dependencies, isPending, isError, error, refetch, isFetching } = useAllDependencies();
  const projectAnalyses = latestPerProject(useStoredProjectAnalyses());
  const dependencyAnalyses = useStoredDependencyAnalyses();
  const [selectedProject, setSelectedProject] = useState("");

  // A project's analysis counts only while it still matches the project's current dependencies.
  const current = useMemo(() => {
    const map = new Map<string, StoredProjectAnalysis>();
    if (!dependencies) return map;
    projectAnalyses
      .filter((stored) => projects.some((project) => project.id === stored.projetId))
      .filter((stored) => isProjectAnalysisCurrent(stored, dependencies.filter((dependency) => dependency.projetId === stored.projetId)))
      .forEach((stored) => map.set(stored.projetId, stored));
    return map;
  }, [projectAnalyses, projects, dependencies]);
  const analysed = [...current.values()];
  const totals = analysed.reduce(
    (sum, stored) => ({ ok: sum.ok + stored.result.nombreAnalysees, failed: sum.failed + stored.result.nombreEchecs, vulnerabilities: sum.vulnerabilities + stored.result.nombreVulnerabilitesTotal }),
    { ok: 0, failed: 0, vulnerabilities: 0 },
  );
  const recentSingles = [...dependencyAnalyses].sort((a, b) => b.analysedAt - a.analysedAt).slice(0, 6);
  const none = analysed.length === 0;

  return (
    <div className="space-y-6">
      <motion.header {...reveal(0)} className="flex flex-wrap items-end justify-between gap-5 pb-2">
        <div className="max-w-2xl">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.01em] text-foreground text-balance sm:text-[26px]">Centre d’analyse</h1>
          <p className="mt-1 text-[13.5px] text-foreground/80 sm:text-[14px]">Identifiez les vulnérabilités connues dans les dépendances Maven de vos projets Java.</p>
        </div>
      </motion.header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <motion.section {...reveal(1)} aria-labelledby="action-dependency" className="app-panel app-panel-accent flex flex-col p-5 sm:p-7">
          <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/30"><PackageSearch className="h-5 w-5" aria-hidden="true" /></span>
          <h2 id="action-dependency" className="text-xl font-medium text-foreground">Analyser une dépendance</h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
            Vérifiez une version Maven précise (groupId, artifactId, version), indépendamment de vos projets.
          </p>
          <Button asChild variant="lime" className="mt-6 self-start rounded-[9px]">
            <Link to={appRoutes.analysesDependency}><ScanLine /> Ouvrir le formulaire</Link>
          </Button>
        </motion.section>

        <motion.section {...reveal(2)} aria-labelledby="action-project" className="app-panel flex flex-col p-5 sm:p-7">
          <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/30"><FolderGit2 className="h-5 w-5" aria-hidden="true" /></span>
          <h2 id="action-project" className="text-xl font-medium text-foreground">Analyser un projet</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Analysez toutes les dépendances d’un de vos projets et consultez le bilan global.</p>
          {!isPending && !isError && projects.length === 0 ? (
            <Button asChild variant="outline" className="mt-6 self-start rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground">
              <Link to={appRoutes.newProject}><FolderPlus /> Créer un projet</Link>
            </Button>
          ) : (
            <form
              className="mt-6 flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (selectedProject) navigate(appRoutes.projectAnalysis(selectedProject));
              }}
            >
              <Select value={selectedProject} onValueChange={setSelectedProject} disabled={projects.length === 0}>
                <SelectTrigger aria-label="Projet à analyser" className="h-11 w-full rounded-[9px] border-transparent vv-control focus:ring-offset-0 sm:flex-1">
                  <SelectValue placeholder="Choisir un projet" />
                </SelectTrigger>
                <SelectContent className="vulnverse-theme rounded-xl border-border bg-card text-foreground">
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id} className="rounded-lg font-mono text-[13px] focus:bg-muted focus:text-foreground">{project.nom}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" variant="lime" className="h-11 rounded-[9px]" disabled={!selectedProject}>
                Ouvrir l’analyse <ArrowRight />
              </Button>
            </form>
          )}
        </motion.section>
      </div>

      <motion.section {...reveal(3)} aria-labelledby="action-smartfix" className="app-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/30"><GitBranch className="h-5 w-5" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 id="action-smartfix" className="text-base font-medium text-foreground">SmartFix</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Comparez une version vulnérable à des versions candidates plus récentes proposées par le serveur.</p>
          </div>
        </div>
        <Button asChild variant="outline" className="flex-none self-start rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground sm:self-auto">
          <Link to={appRoutes.smartfix}>Ouvrir SmartFix <ArrowRight /></Link>
        </Button>
      </motion.section>

      <motion.section {...reveal(4)} aria-label="Indicateurs des analyses applicables" className="app-panel grid grid-cols-1 gap-px overflow-hidden bg-border/60 sm:grid-cols-2 xl:grid-cols-4 [&>*]:bg-card/95">
        <StatCell
          label="Projets analysés"
          value={`${analysed.length}/${projects.length}`}
          caption="Configurations actuelles"
          visual={<RingGauge value={projects.length ? analysed.length / projects.length : 0} label="Projets avec une analyse applicable" />}
        />
        <StatCell label="Analyses réussies" value={none ? "—" : totals.ok} tone={none ? "default" : "success"} caption={none ? "Aucune analyse effectuée" : "Dépendances avec un résultat"} />
        <StatCell label="Échecs d’analyse" value={none ? "—" : totals.failed} tone={totals.failed ? "warning" : "default"} caption={none ? "Aucune analyse effectuée" : "État de sécurité inconnu"} />
        <StatCell label="Vulnérabilités signalées" value={totals.ok ? totals.vulnerabilities : "—"} tone={totals.vulnerabilities ? "accent" : "default"} caption={none ? "Aucune analyse effectuée" : "Analyses applicables"} />
      </motion.section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <motion.section {...reveal(5)} aria-labelledby="projects-analysis" className="app-panel p-5 sm:p-6">
          <h2 id="projects-analysis" className="mb-5 text-base font-medium text-foreground">Projets et état d’analyse</h2>
          {isPending ? (
            <LoadingRows label="Chargement de vos projets…" rows={2} />
          ) : isError ? (
            <LoadError error={error} onRetry={refetch} retrying={isFetching} />
          ) : projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun projet pour le moment.</p>
          ) : (
            <ul className="space-y-2">
              {projects.map((project) => {
                const stored = current.get(project.id);
                const count = dependencies?.filter((dependency) => dependency.projetId === project.id).length ?? 0;
                return (
                  <li key={project.id} className="app-row flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link to={appRoutes.project(project.id)} className="break-all font-mono text-[13px] text-foreground underline-offset-4 hover:text-accent hover:underline">{project.nom}</Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {plural(count, "dépendance")} ·{" "}
                        {stored
                          ? `analysé à ${formatAnalysisTime(stored.analysedAt)} · ${plural(stored.result.nombreVulnerabilitesTotal, "vulnérabilité")} · ${plural(stored.result.nombreEchecs, "échec")}`
                          : "aucune analyse effectuée"}
                      </p>
                    </div>
                    <Button asChild variant="outline" size="sm" className="self-start rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground sm:self-auto">
                      <Link to={appRoutes.projectAnalysis(project.id)} aria-label={`${stored ? "Consulter les résultats de" : "Analyser"} ${project.nom}`}>
                        {stored ? "Consulter les résultats" : "Analyser"} <ArrowRight />
                      </Link>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </motion.section>

        <motion.section {...reveal(6)} aria-labelledby="single-analyses" className="app-panel p-5 sm:p-6">
          <h2 id="single-analyses" className="mb-5 text-base font-medium text-foreground">Analyses individuelles de cette session</h2>
          {recentSingles.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-4 py-8 text-center">
              <Box className="mb-3 h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Aucune analyse individuelle pendant cette session.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {recentSingles.map((stored) => {
                const outcome = outcomeOf(stored.result);
                return (
                  <li key={formatCoordinates(stored.input)}>
                    <Link
                      to={appRoutes.analysesDependencyFor(stored.input)}
                      className="app-row flex items-center justify-between gap-3 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-[13px] text-foreground">{stored.input.artifactId} <span className="text-muted-foreground">{stored.input.version}</span></span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">{stored.input.groupId} · {formatAnalysisTime(stored.analysedAt)}</span>
                      </span>
                      <span className="flex flex-none items-center gap-3 text-[13px]">
                        {outcome === "vulnerable" && <span className="text-accent">{stored.result.nombreVulnerabilites}</span>}
                        <DependencyStatusBadge status={outcome === "vulnerable" ? "vulnerable" : outcome === "clean" ? "noAdvisory" : "error"} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Les analyses des projets sont enregistrées. Les recherches individuelles restent dans cette session.</span>
          </div>
        </motion.section>
      </div>
    </div>
  );
};

export default AnalysisCenter;
