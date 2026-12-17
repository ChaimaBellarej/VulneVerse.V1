import ProjectSteps from "@/components/app/ProjectSteps";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, Box, ChevronDown, CircleDashed, GitBranch, History, Plus, RotateCw, ScanLine, ServerCrash, ShieldCheck, Wand2 } from "lucide-react";
import NotFoundState from "@/components/app/NotFoundState";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { cardClassName, SeverityChip } from "@/components/app/DashboardParts";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import { SeverityDistribution } from "@/components/analysis/SeverityBadge";
import VulnerabilityList from "@/components/analysis/VulnerabilityList";
import { notifySuccess } from "@/components/projects/notify";
import { useProjectHistory, outcomeOf, toVulnerability, useAnalyseProject, useStoredProjectAnalysis } from "@/hooks/useAnalyses";
import { useProjectDependencies } from "@/hooks/useDependencies";
import { useProjectDetail } from "@/hooks/useProjects";
import { severityLevel } from "@/lib/severity";
import { GraphQLRequestError } from "@/lib/graphql/client";
import type { BilanDependance } from "@/lib/graphql/analyses";
import type { SeverityLevel } from "@/types/vulnverse";
import { cn } from "@/lib/utils";

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;
const formatWhen = (value: string | number) =>
  new Date(value).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
/** Outcome of a saved analysis as the backend reports it. */
const etatLabel = (etat: string) => (etat === "PARTIELLE" ? "Partielle" : etat === "ECHOUEE" ? "Échouée" : "Terminée");

const brandButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-60";
const mutedButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-muted px-4 text-sm font-medium text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
const smallButton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type ResultFilter = "all" | "vulnerable" | "failed";

/**
 * Corrections of one dependency (analysis with corrections only). A failed search is reported apart:
 * the analysis result above stays valid, and no suggestion is invented.
 */
const CorrectionsBlock = ({ item, projectId, applicable }: { item: BilanDependance; projectId: string; applicable: boolean }) => {
  const { corrections, erreurCorrections, dependance } = item;
  return (
    <div className="border-t border-border bg-background/40 px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Corrections proposées</p>
        {applicable && dependance.id && (
          <Link to={appRoutes.projectSmartFix(projectId) + "?dependencyId=" + encodeURIComponent(dependance.id)} className="inline-flex items-center gap-1 text-xs text-foreground underline-offset-4 hover:text-brand hover:underline">
            <Wand2 className="size-3.5" aria-hidden="true" /> Examiner dans SmartFix
          </Link>
        )}
      </div>
      {erreurCorrections ? (
        <p className="flex items-start gap-2 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-3.5 flex-none" aria-hidden="true" />
          <span><span className="font-medium">Recherche de corrections impossible.</span> {erreurCorrections}</span>
        </p>
      ) : !corrections ? (
        <p className="text-xs text-muted-foreground">Aucune recherche de corrections renvoyée pour cette dépendance.</p>
      ) : corrections.suggestions.length === 0 ? (
        <p className="text-xs text-muted-foreground">Aucune version candidate proposée. {corrections.message}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {corrections.suggestions.map((suggestion) => (
            <li key={suggestion.versionCandidate} className="rounded-xl bg-card px-3 py-2 text-xs ring-1 ring-border" title={suggestion.message}>
              <span className="font-mono text-[13px] text-foreground">{suggestion.versionCandidate}</span>
              <span className="ml-2 text-muted-foreground">
                {suggestion.nombreVulnerabilites} avis · {suggestion.diminutionAvis > 0 ? `−${suggestion.diminutionAvis}` : suggestion.diminutionAvis < 0 ? `+${-suggestion.diminutionAvis}` : "aucune diminution"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Advisories of one dependency by severity, as the chips of the Dashboard. */
const severityCounts = (item: BilanDependance) => {
  const counts: Record<SeverityLevel, number> = { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 };
  for (const vulnerability of item.analyse?.vulnerabilites ?? []) counts[severityLevel(vulnerability.gravite)] += 1;
  return counts;
};

const isFailed = (item: BilanDependance) => !item.analyse || outcomeOf(item.analyse) === "notPerformed";

/** One BilanDependance: an error (analyse = null) or a non-performed analysis is never shown as "0 vulnérabilité". */
const ResultRow = ({ item, projectId, index, withCorrections, applicable }: { item: BilanDependance; projectId: string; index: number; withCorrections: boolean; applicable: boolean }) => {
  const [open, setOpen] = useState(false);
  const { dependance, analyse, erreur } = item;
  const failed = isFailed(item);
  const count = analyse?.nombreVulnerabilites ?? 0;
  const vulnerabilities = analyse ? analyse.vulnerabilites.map(toVulnerability) : [];
  const counts = severityCounts(item);
  const panelId = `result-${dependance.id ?? index}`;
  const label = `${dependance.artifactId} ${dependance.version}`;

  return (
    <li className={cn("rounded-xl bg-card ring-1 ring-border", failed && "ring-warning/40")}>
      <div className="grid grid-cols-1 gap-2 px-4 py-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_250px] md:items-center md:gap-4">
        <div className="min-w-0">
          {applicable && dependance.id ? (
            <Link to={appRoutes.projectDependency(projectId, dependance.id)} className="block truncate text-sm font-medium text-foreground underline-offset-4 hover:text-brand hover:underline">
              {dependance.artifactId}
            </Link>
          ) : (
            <span className="block truncate text-sm font-medium text-foreground">{dependance.artifactId}</span>
          )}
          <p className="truncate font-mono text-[11px] text-muted-foreground" title={dependance.groupId}>{dependance.groupId}</p>
        </div>
        <p className="font-mono text-[12.5px] text-foreground"><span className="mr-2 font-sans text-[11px] text-muted-foreground md:hidden">Version</span>{dependance.version}</p>
        <div className="min-w-0 text-sm">
          {!analyse ? (
            <p className="flex items-start gap-2 text-warning">
              <AlertTriangle className="mt-0.5 size-4 flex-none" aria-hidden="true" />
              <span><span className="font-medium">Analyse impossible</span><span className="block break-words text-xs text-warning/80">{erreur ?? "Le serveur n’a pas précisé la cause de l’échec."}</span></span>
            </p>
          ) : failed ? (
            <p className="flex items-start gap-2 text-warning">
              <AlertTriangle className="mt-0.5 size-4 flex-none" aria-hidden="true" />
              <span><span className="font-medium">Analyse non effectuée</span><span className="block break-words text-xs text-warning/80">{analyse.message}</span></span>
            </p>
          ) : count > 0 ? (
            <span className="flex flex-wrap items-center gap-1.5" title={plural(count, "vulnérabilité")}>
              {counts.critical > 0 && <SeverityChip level="critical">{counts.critical}</SeverityChip>}
              {counts.high > 0 && <SeverityChip level="high">{counts.high}</SeverityChip>}
              {counts.medium > 0 && <SeverityChip level="medium">{counts.medium}</SeverityChip>}
              {counts.low > 0 && <SeverityChip level="low">{counts.low}</SeverityChip>}
              {counts.unknown > 0 && <SeverityChip level="unknown">{counts.unknown}</SeverityChip>}
              <span className="text-xs text-muted-foreground">{count} avis</span>
            </span>
          ) : (
            <span className="dash-tag" title="Aucun avis connu signalé : ce n’est pas une garantie d’absence de faille">Aucun avis connu</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2 md:flex-nowrap md:justify-self-end">
          {applicable && !failed && count > 0 && !withCorrections && dependance.id && (
            <Link to={appRoutes.projectSmartFix(projectId) + "?dependencyId=" + encodeURIComponent(dependance.id)} aria-label={`Rechercher des corrections pour ${label}`} className={smallButton}>
              <Wand2 className="size-3.5" aria-hidden="true" /> SmartFix
            </Link>
          )}
          {!failed && vulnerabilities.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={`${open ? "Masquer" : "Voir"} les vulnérabilités de ${label}`}
              onClick={() => setOpen((value) => !value)}
              className={smallButton}
            >
              {open ? "Masquer" : "Vulnérabilités"}
              <ChevronDown className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {open && vulnerabilities.length > 0 && (
        <div id={panelId} className="border-t border-border p-3 sm:p-4">
          <VulnerabilityList vulnerabilities={vulnerabilities} idPrefix={panelId} variant="compact" />
        </div>
      )}
      {withCorrections && <CorrectionsBlock applicable={applicable} item={item} projectId={projectId} />}
    </li>
  );
};

/**
 * Analysis of a real project (analyserProjet with an execution key), launched only by the user.
 * Opens on the last analysis saved in MySQL (derniereAnalyse); earlier ones are read with historiqueAnalyses
 * and obtenirAnalyse. An obsolete analysis stays readable but is marked as such.
 */
const ProjectAnalysis = () => {
  const { projectId } = useParams();
  const projectQuery = useProjectDetail(projectId);
  const project = projectQuery.data;
  const dependenciesQuery = useProjectDependencies(projectId, project?.nom ?? "");
  const history = useProjectHistory(projectId);
  const [selection, select] = useState({ project: projectId, id: "" });
  const selected = selection.project === projectId ? selection.id : "";
  const { latest: stored, saved, query: report } = useStoredProjectAnalysis(projectId, selected);
  const analyse = useAnalyseProject();
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  const result = stored?.result;
  const allVulnerabilities = useMemo(
    () => (result ? result.resultats.flatMap((item) => (item.analyse && item.analyse.analyseEffectuee ? item.analyse.vulnerabilites.map(toVulnerability) : [])) : []),
    [result],
  );

  useEffect(() => {
    if (analyse.isSuccess || analyse.isError) resultsHeading.current?.focus();
  }, [analyse.isSuccess, analyse.isError]);

  if (projectQuery.isPending) return <div className={cn(cardClassName)}><LoadingRows label="Chargement du projet…" rows={2} /></div>;
  if (projectQuery.isError) return <div className={cn(cardClassName)}><LoadError error={projectQuery.error} onRetry={() => void projectQuery.refetch()} retrying={projectQuery.isFetching} /></div>;
  if (!project) {
    return (
      <NotFoundState title="Projet introuvable" backTo={appRoutes.projects} backLabel="Retour à mes projets">
        Aucun de vos projets ne correspond à l’identifiant <span className="break-all font-mono text-foreground">{projectId}</span>. Il a peut-être été supprimé.
      </NotFoundState>
    );
  }

  const dependencies = dependenciesQuery.data;
  const launch = (withCorrections = false) => {
    if (analyse.isPending) return;
    analyse.mutate(
      { projetId: project.id, withCorrections },
      {
        onSuccess: (bilan) => {
          select({ project: projectId, id: "" });
          notifySuccess(withCorrections ? "Analyse avec corrections terminée" : "Analyse terminée", `${bilan.nomProjet} · ${plural(bilan.nombreAnalysees, "dépendance")} analysée${bilan.nombreAnalysees > 1 ? "s" : ""}, ${plural(bilan.nombreEchecs, "échec")}.`);
        },
      },
    );
  };
  const runningWithCorrections = analyse.isPending && analyse.variables?.withCorrections;
  const networkError = analyse.error instanceof GraphQLRequestError && analyse.error.kind === "network";

  const hasDependencies = Boolean(dependencies?.length);
  const applicable = Boolean(saved?.applicable);
  const latestEntry = history.data?.[0];
  const viewingOlder = Boolean(selected);
  const lastState = !latestEntry ? null : !latestEntry.applicable ? "obsolete" : latestEntry.etat;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={appRoutes.project(project.id)} className="inline-flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft className="size-4 flex-none" aria-hidden="true" /> <span className="truncate">{project.nom}</span>
        </Link>
        <ProjectSteps current={3} hasProject hasDependencies={hasDependencies} hasAnalysis={Boolean(result)} />
      </div>

      {/* Project and its single main action. */}
      <motion.header {...reveal(1)} className={cn(cardClassName, "flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between")}>
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-xl bg-brand text-white"><ScanLine className="size-5" /></span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold text-foreground">{project.nom}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span>{dependencies ? plural(dependencies.length, "dépendance") : "Chargement des dépendances…"}</span>
              <span aria-hidden="true">·</span>
              {history.isPending ? (
                <span>Chargement de l’historique…</span>
              ) : latestEntry ? (
                <>
                  <span>Dernière analyse : {formatWhen(latestEntry.dateAnalyse)}</span>
                  {lastState === "obsolete" ? (
                    <span className="dash-tag !text-warning" title="Les dépendances ont changé depuis cette analyse">Obsolète</span>
                  ) : lastState === "PARTIELLE" || lastState === "ECHOUEE" ? (
                    <span className="dash-tag !text-warning">{etatLabel(lastState)}</span>
                  ) : (
                    <span className="dash-tag !text-success">À jour</span>
                  )}
                </>
              ) : (
                <span className="dash-tag">Jamais analysé</span>
              )}
            </p>
          </div>
        </div>
        {hasDependencies && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={mutedButton} onClick={() => launch(true)} disabled={analyse.isPending} title="Analyse complète, avec la recherche de versions candidates pour chaque dépendance">
              <GitBranch className="size-4" aria-hidden="true" /> {runningWithCorrections ? "Analyse en cours…" : "Avec corrections"}
            </button>
            <button type="button" className={brandButton} onClick={() => launch(false)} disabled={analyse.isPending}>
              <ScanLine className="size-4" aria-hidden="true" /> {analyse.isPending && !runningWithCorrections ? "Analyse en cours…" : result ? "Relancer l’analyse" : "Analyser les vulnérabilités"}
            </button>
          </div>
        )}
      </motion.header>

      {history.isError && <div className={cardClassName}><LoadError error={history.error} onRetry={() => void history.refetch()} retrying={history.isFetching} /></div>}

      {report.isError ? (
        <div className={cardClassName}><LoadError error={report.error} onRetry={() => void report.refetch()} retrying={report.isFetching} /></div>
      ) : report.isPending || dependenciesQuery.isPending ? (
        <div className={cardClassName}><LoadingRows label="Chargement de l’analyse enregistrée…" rows={2} /></div>
      ) : dependenciesQuery.isError ? (
        <div className={cardClassName}><LoadError error={dependenciesQuery.error} onRetry={() => void dependenciesQuery.refetch()} retrying={dependenciesQuery.isFetching} /></div>
      ) : !result && !dependencies?.length ? (
        <motion.section {...reveal(2)} className={cn(cardClassName, "flex flex-col items-center py-10 text-center")}>
          <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><Box className="size-5" /></span>
          <p className="font-medium text-foreground">Aucune dépendance à analyser</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">Importez d’abord le pom.xml du projet.</p>
          <Link to={appRoutes.projectPom(project.id)} className={cn(brandButton, "mt-5")}><Plus className="size-4" aria-hidden="true" /> Importer le pom.xml</Link>
        </motion.section>
      ) : analyse.isPending ? (
        <div role="status" aria-live="polite" className={cn(cardClassName, "flex flex-col items-center py-10 text-center")}>
          <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand text-white"><ScanLine className="size-5" /></span>
          <p className="font-medium text-foreground">{runningWithCorrections ? "Analyse avec corrections en cours…" : "Analyse en cours…"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{plural(dependencies?.length ?? 0, "dépendance")} · le bilan s’affiche à la fin de l’analyse.</p>
          <div aria-hidden="true" className="relative mt-5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted">
            <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-brand motion-safe:animate-[analysis-indeterminate_1.4s_ease-in-out_infinite]" />
          </div>
        </div>
      ) : analyse.isError ? (
        <section className={cn(cardClassName, "ring-warning/40")}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-xl bg-warning/15 text-warning">
              {networkError ? <ServerCrash className="size-5" /> : <AlertTriangle className="size-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <h2 ref={resultsHeading} tabIndex={-1} className="text-sm font-semibold text-foreground focus:outline-none">{networkError ? "Serveur VulnVerse injoignable" : "Analyse impossible"}</h2>
              <p className="mt-1 text-sm text-warning">{analyse.error instanceof Error ? analyse.error.message : "Une erreur inattendue est survenue."}</p>
              <p className="mt-1 text-sm text-muted-foreground">Aucun bilan obtenu : l’état de sécurité du projet reste inconnu.</p>
            </div>
            <button type="button" className={mutedButton} onClick={() => launch(Boolean(analyse.variables?.withCorrections))}><RotateCw className="size-4" aria-hidden="true" /> Réessayer</button>
          </div>
        </section>
      ) : !result || !stored ? (
        <motion.section {...reveal(2)} className={cn(cardClassName, "flex flex-col items-center py-10 text-center")}>
          <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><CircleDashed className="size-5" /></span>
          <h2 ref={resultsHeading} tabIndex={-1} className="font-medium text-foreground focus:outline-none">Aucune analyse enregistrée</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">Sans analyse, l’état de sécurité de ces dépendances est inconnu : ce n’est pas « 0 vulnérabilité ».</p>
        </motion.section>
      ) : (
        <ResultsView
          projectId={project.id}
          result={result}
          withCorrections={stored.withCorrections}
          analysedAt={stored.analysedAt}
          etat={saved?.etat ?? "TERMINEE"}
          applicable={applicable}
          viewingOlder={viewingOlder}
          allVulnerabilities={allVulnerabilities}
          resultsHeading={resultsHeading}
          historySelect={
            history.data && history.data.length > 0 ? (
              <label className="relative inline-flex max-w-full items-center self-start sm:self-auto">
                <History className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
                <span className="sr-only">Analyse affichée</span>
                <select
                  value={selected}
                  onChange={(event) => select({ project: projectId, id: event.target.value })}
                  className="h-9 max-w-full appearance-none truncate rounded-full border border-border bg-background pl-9 pr-9 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Dernière analyse</option>
                  {history.data.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {formatWhen(entry.dateAnalyse)} · {etatLabel(entry.etat).toLowerCase()}{entry.avecCorrections ? " · avec corrections" : ""} · {entry.applicable ? "actuelle" : "obsolète"}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" aria-hidden="true" />
              </label>
            ) : null
          }
        />
      )}
    </div>
  );
};

/** Summary card (figures, severity distribution) and the results by dependency of the analysis shown. */
const ResultsView = ({
  projectId, result, withCorrections, analysedAt, etat, applicable, viewingOlder, allVulnerabilities, resultsHeading, historySelect,
}: {
  projectId: string;
  result: NonNullable<ReturnType<typeof useStoredProjectAnalysis>["latest"]>["result"];
  withCorrections: boolean;
  analysedAt: number;
  etat: string;
  applicable: boolean;
  viewingOlder: boolean;
  allVulnerabilities: ReturnType<typeof toVulnerability>[];
  resultsHeading: React.RefObject<HTMLHeadingElement>;
  historySelect: React.ReactNode;
}) => {
  const [filter, setFilter] = useState<ResultFilter>("all");
  const vulnerableCount = result.resultats.filter((item) => !isFailed(item) && (item.analyse?.nombreVulnerabilites ?? 0) > 0).length;
  const failedCount = result.resultats.filter(isFailed).length;
  const visible = result.resultats
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => (filter === "all" ? true : filter === "failed" ? isFailed(item) : !isFailed(item) && (item.analyse?.nombreVulnerabilites ?? 0) > 0));
  const figures = [
    { label: "Dépendances analysées", value: `${result.nombreAnalysees}/${result.nombreDependances}`, tone: "text-foreground" },
    { label: "Vulnérabilités signalées", value: result.nombreAnalysees ? String(result.nombreVulnerabilitesTotal) : "—", tone: result.nombreVulnerabilitesTotal ? "text-danger" : "text-foreground" },
    { label: "Échecs", value: String(result.nombreEchecs), tone: result.nombreEchecs ? "text-warning" : "text-foreground" },
  ];

  return (
    <>
      <motion.section {...reveal(2)} aria-labelledby="analysis-summary" className={cardClassName}>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 id="analysis-summary" ref={resultsHeading} tabIndex={-1} className="text-sm font-semibold text-foreground focus:outline-none">
              Analyse du {new Date(analysedAt).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
            </h2>
            {withCorrections && <span className="dash-tag">Avec corrections</span>}
            {etat !== "TERMINEE" && <span className="dash-tag !text-warning">{etatLabel(etat)}</span>}
            {applicable ? <span className="dash-tag !text-success">Configuration actuelle</span> : <span className="dash-tag !text-warning">Analyse obsolète</span>}
          </div>
          {historySelect}
        </div>

        {!applicable && (
          <p role="note" className="mb-4 flex gap-2 rounded-xl bg-warning/10 px-3 py-2 text-[13px] text-foreground ring-1 ring-warning/30">
            <AlertTriangle className="mt-0.5 size-4 flex-none text-warning" aria-hidden="true" />
            Les dépendances du projet ont changé depuis cette analyse{viewingOlder ? "" : " : relancez l’analyse pour la configuration actuelle"}. Ce résultat reste consultable à titre d’historique.
          </p>
        )}

        <div className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)]">
          {figures.map((item) => (
            <div key={item.label} className="min-w-0 rounded-xl bg-background px-3 py-3 ring-1 ring-border sm:px-4">
              <p className={cn("text-2xl font-semibold leading-none tabular-nums sm:text-3xl", item.tone)}>{item.value}</p>
              <p className="mt-2 text-[11px] leading-tight text-muted-foreground sm:text-xs">{item.label}</p>
            </div>
          ))}
          <div className="flex flex-col justify-center rounded-xl bg-background px-4 py-3 ring-1 ring-border col-span-3 xl:col-span-1">
            {allVulnerabilities.length > 0 ? (
              <>
                <p className="mb-2 text-xs text-muted-foreground">Répartition par gravité</p>
                <SeverityDistribution vulnerabilities={allVulnerabilities} />
              </>
            ) : result.nombreAnalysees > 0 ? (
              <p className="flex items-center gap-2 text-sm text-foreground">
                <ShieldCheck className="size-4 flex-none text-success" aria-hidden="true" />
                <span>Aucun avis connu<span className="block text-xs text-muted-foreground">Ce n’est pas une garantie d’absence de faille.</span></span>
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Aucun résultat de sécurité disponible.</p>
            )}
          </div>
        </div>

        {result.nombreEchecs > 0 && (
          <p role="note" className="mt-3 flex gap-2 text-[13px] text-muted-foreground">
            <AlertTriangle className="mt-0.5 size-4 flex-none text-warning" aria-hidden="true" />
            {result.nombreAnalysees > 0
              ? `Analyse partielle : ${plural(result.nombreEchecs, "dépendance")} sans résultat, état inconnu (ce n’est pas « 0 vulnérabilité »).`
              : "Aucune dépendance n’a pu être analysée : aucun résultat de sécurité n’est disponible."}
          </p>
        )}
      </motion.section>

      <motion.section {...reveal(3)} aria-labelledby="results-title" className={cn(cardClassName, "p-4 sm:p-5")}>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="results-title" className="text-sm font-semibold text-foreground">Résultats par dépendance</h2>
          <div role="tablist" aria-label="Filtrer les résultats" className="flex flex-wrap gap-2">
            {([
              { id: "all", label: `Toutes · ${result.resultats.length}` },
              { id: "vulnerable", label: `Avec avis · ${vulnerableCount}` },
              ...(failedCount ? [{ id: "failed", label: `Échecs · ${failedCount}` }] : []),
            ] as { id: ResultFilter; label: string }[]).map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={filter === option.id}
                onClick={() => setFilter(option.id)}
                className={cn(
                  "rounded-full px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  filter === option.id ? "bg-brand text-brand-foreground" : "bg-muted text-foreground hover:bg-[hsl(var(--vv-control-active))]",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="mb-2 hidden grid-cols-[minmax(0,1.5fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_250px] gap-4 rounded-xl bg-muted px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground md:grid">
          <span>Dépendance</span><span>Version</span><span>Résultat</span><span className="text-right">Actions</span>
        </div>
        {visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Aucune dépendance dans cette catégorie.</p>
        ) : (
          <ul className="space-y-2">
            {visible.map(({ item, index }) => (
              <ResultRow applicable={applicable} key={item.dependance.id ?? index} item={item} projectId={projectId} index={index} withCorrections={withCorrections} />
            ))}
          </ul>
        )}
      </motion.section>
    </>
  );
};

export default ProjectAnalysis;
