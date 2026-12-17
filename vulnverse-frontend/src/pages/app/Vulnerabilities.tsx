import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ChevronLeft, ChevronDown, ChevronRight, CircleAlert, ExternalLink, Expand, Flame, FolderGit2, History, Package, Plus, RefreshCw, ScanLine, ShieldAlert, TriangleAlert, Wand2, X } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FilterTabs, PageHeader, redButtonClassName, RowMenuTrigger, rowMenuClassName, rowMenuItemClassName, SearchField, SeverityChip, StatCard, StatGrid, TablePanel,
} from "@/components/app/DashboardParts";
import { formatDay, formatStamp, plural } from "@/components/app/dashboardFormat";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { appRoutes } from "@/components/app/navigation";
import { useAnalyseProject, useHistoryDashboard } from "@/hooks/useAnalyses";
import { useProjects } from "@/hooks/useProjects";
import { useSessionVulnerabilities, type ResultBase, type ResultSource, type VulnerabilityRow } from "@/hooks/useSessionVulnerabilities";
import type { SeverityLevel } from "@/types/vulnverse";
import { cn } from "@/lib/utils";

/**
 * "Vulnérabilités" in the Smart Home look: four figure cards, then one table card (severity pills, search,
 * project filter, sort) and a details side panel. Rows come from useSessionVulnerabilities: the applicable
 * analysis of each project saved in MySQL (tableauAnalyses, never an obsolete one) plus this session's one-off
 * analyses. Nothing is analysed on load; an analysis is sent only when the user picks a project in
 * "Analyser un projet". Without any analysis the figures read "—", never 0; severities are shown as provided.
 */

type Filter = "all" | "critical" | "high" | "medium" | "lowUnknown";
type SortKey = "severity" | "recent" | "dependency" | "project";

const sortLabels: Record<SortKey, string> = {
  severity: "Gravité",
  recent: "Plus récentes",
  dependency: "Dépendance A → Z",
  project: "Projet A → Z",
};
const projectName = (row: ResultBase) => (row.source.kind === "project" ? row.source.projetNom : "Analyse ponctuelle");
const sorters: Record<SortKey, (a: VulnerabilityRow, b: VulnerabilityRow) => number> = {
  // The hook already orders by severity, then most recent.
  severity: () => 0,
  recent: (a, b) => b.analysedAt - a.analysedAt,
  dependency: (a, b) => a.coordinates.artifactId.localeCompare(b.coordinates.artifactId, "fr") || a.coordinates.version.localeCompare(b.coordinates.version),
  project: (a, b) => projectName(a).localeCompare(projectName(b), "fr"),
};
const levelsOf: Record<Exclude<Filter, "all">, SeverityLevel[]> = { critical: ["critical"], high: ["high"], medium: ["medium"], lowUnknown: ["low", "unknown"] };
const pillSelect = "h-10 w-full appearance-none rounded-full border border-border bg-background pl-4 pr-9 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const PAGE_SIZE = 10;

/** Explicit re-analysis of one real project, chosen by the user (analyserProjet, avecCorrections: false). */
const RelaunchButton = ({ analysedIds }: { analysedIds: string[] }) => {
  const projects = useProjects();
  const analyseProject = useAnalyseProject();
  const [runningId, setRunningId] = useState<string | null>(null);

  const relaunch = (projetId: string, nom: string) => {
    setRunningId(projetId);
    analyseProject.mutate(
      { projetId, withCorrections: false },
      {
        onSuccess: (result) => toast.success(`Analyse terminée : ${result.nomProjet}`, { description: `${plural(result.nombreAnalysees, "dépendance analysée", "dépendances analysées")}, ${plural(result.nombreEchecs, "échec", "échecs")}.` }),
        onError: (error: Error) => toast.error(`L’analyse de ${nom} a échoué.`, { description: error.message }),
        onSettled: () => setRunningId(null),
      },
    );
  };
  const running = analyseProject.isPending;
  // Projects already analysed in this session first: relaunching them refreshes the table.
  const list = [...(projects.data ?? [])].sort((a, b) => Number(analysedIds.includes(b.id)) - Number(analysedIds.includes(a.id)));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" disabled={running} className={redButtonClassName}>
          {running ? <RefreshCw className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : <ScanLine className="size-4" aria-hidden="true" />}
          {running ? "Analyse en cours…" : "Analyser un projet"}
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="vulnverse-theme w-72 rounded-xl border-border bg-popover p-1.5 text-popover-foreground">
        <DropdownMenuLabel className="px-3 py-2 text-xs font-normal text-muted-foreground">Choisissez le projet à analyser</DropdownMenuLabel>
        {projects.isPending ? (
          <p className="px-3 py-2 text-sm text-muted-foreground">Chargement des projets…</p>
        ) : projects.isError ? (
          <p className="px-3 py-2 text-sm text-warning">Impossible de charger vos projets.</p>
        ) : list.length === 0 ? (
          <DropdownMenuItem asChild className="cursor-pointer rounded-lg px-3 py-2 text-[14px]">
            <Link to={appRoutes.newProject}><Plus className="mr-2 h-4 w-4" /> Créer un projet</Link>
          </DropdownMenuItem>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {list.map((project) => (
              <DropdownMenuItem key={project.id} disabled={running} onSelect={() => relaunch(project.id, project.nom)} className="cursor-pointer justify-between gap-4 rounded-lg px-3 py-2 text-[14px]">
                <span className="flex min-w-0 items-center gap-2">
                  <FolderGit2 className="size-4 flex-none text-brand" aria-hidden="true" />
                  <span className="truncate">{project.nom}</span>
                </span>
                {runningId === project.id ? (
                  <RefreshCw className="h-3.5 w-3.5 flex-none motion-safe:animate-spin" aria-label="Analyse en cours" />
                ) : analysedIds.includes(project.id) ? (
                  <span className="flex-none text-[11px] text-muted-foreground">déjà analysé</span>
                ) : null}
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/** Key of a result's origin, for the project filter. */
const sourceKey = (source: ResultSource) => (source.kind === "project" ? `p:${source.projetId}` : "free");

const columns = ["Gravité", "Identifiant et résumé", "Dépendance", "Projet", "Analyse", ""];

const Vulnerabilities = () => {
  const session = useSessionVulnerabilities();
  const history = useHistoryDashboard();
  const projects = useProjects();
  const nameOf = (id: string) => projects.data?.find((project) => project.id === id)?.nom ?? "Projet";
  const { vulnerabilityRows, outcomeRows, projectIds, analysedCount, lastAnalysis, hasResults } = session;
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [details, setDetails] = useState<VulnerabilityRow | null>(null);
  const [projectFilter, setProjectFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("severity");

  const count = (levels: SeverityLevel[]) => vulnerabilityRows.filter((row) => levels.includes(row.level)).length;
  const total = vulnerabilityRows.length;
  const unknown = count(["unknown"]);
  const failed = outcomeRows.filter((row) => row.outcome === "failed");
  const clean = outcomeRows.filter((row) => row.outcome === "clean");
  // Figures only once at least one analysis succeeded: never a 0 standing for "not analysed".
  const known = analysedCount > 0;
  // A row is one occurrence (an advisory on one dependency of one project): the same advisory id can appear several times.
  const distinctAdvisories = new Set(vulnerabilityRows.map((row) => row.vulnerability.id)).size;
  const projectOptions = [...new Map(vulnerabilityRows.map((row) => [sourceKey(row.source), projectName(row)])).entries()];
  // Projects whose last saved analysis no longer matches their dependencies: kept in their history, not counted here.
  const obsolete = (history.data?.projets ?? []).filter((project) => project.derniere && !project.actuelle);
  const noAnalysis = session.error ? "Données indisponibles" : session.loading ? "Chargement…" : hasResults ? "Aucune analyse aboutie" : "Aucune analyse applicable";

  const needle = query.trim().toLowerCase();
  const visible = vulnerabilityRows
    .filter((row) => filter === "all" || levelsOf[filter].includes(row.level))
    .filter((row) => projectFilter === "all" || sourceKey(row.source) === projectFilter)
    .filter((row) =>
      !needle ||
      [row.vulnerability.id, row.vulnerability.resume ?? "", row.coordinates.groupId, row.coordinates.artifactId, row.coordinates.version, projectName(row)]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    )
    .sort(sorters[sort]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const rows = visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: `Toutes · ${total}` },
    { id: "critical", label: `Critiques · ${count(["critical"])}` },
    { id: "high", label: `Élevées · ${count(["high"])}` },
    { id: "medium", label: `Moyennes · ${count(["medium"])}` },
    { id: "lowUnknown", label: `Faibles et inconnues · ${count(["low", "unknown"])}` },
  ];
  const resetPage = () => setPage(0);

  const emptyMessage = !hasResults
    ? null
    : total === 0
      ? "Aucune vulnérabilité signalée par les analyses applicables. Ce n’est pas une preuve d’absence de faille."
      : "Aucune vulnérabilité ne correspond à ces filtres.";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vulnérabilités"
        subtitle="Les avis signalés par les analyses à jour de vos projets Maven."
        action={<RelaunchButton analysedIds={projectIds} />}
      />

      <StatGrid label="Synthèse">
        <StatCard
          index={1}
          icon={ShieldAlert}
          label="Vulnérabilités signalées"
          value={known ? total : null}
          caption={known ? `${plural(total, "occurrence", "occurrences")} · ${plural(distinctAdvisories, "identifiant distinct", "identifiants distincts")}` : noAnalysis}
        />
        <StatCard index={2} icon={Flame} label="Critiques" value={known ? count(["critical"]) : null} caption={known ? "Gravité critique" : noAnalysis} />
        <StatCard index={3} icon={TriangleAlert} label="Élevées" value={known ? count(["high"]) : null} caption={known ? "Gravité élevée" : noAnalysis} />
        <StatCard
          index={4}
          icon={CircleAlert}
          label="Moyennes et faibles"
          value={known ? count(["medium", "low"]) : null}
          caption={known ? `${plural(count(["medium"]), "moyenne", "moyennes")} · ${plural(count(["low"]), "faible", "faibles")}${unknown ? ` · ${unknown} inconnue${unknown > 1 ? "s" : ""}` : ""}` : noAnalysis}
        />
      </StatGrid>

      {obsolete.length > 0 && (
        <p role="note" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm ring-1 ring-border">
          <History className="size-4 flex-none text-warning" aria-hidden="true" />
          <span>
            {obsolete.length === 1 ? "1 projet a" : `${obsolete.length} projets ont`} une analyse obsolète, non comptée ici :
          </span>
          {obsolete.slice(0, 3).map((project, index) => (
            <span key={project.projetId}>
              <Link to={appRoutes.projectAnalysis(project.projetId)} className="text-foreground underline-offset-4 hover:text-brand hover:underline">{nameOf(project.projetId)}</Link>
              {index < Math.min(obsolete.length, 3) - 1 ? "," : obsolete.length > 3 ? "…" : ""}
            </span>
          ))}
        </p>
      )}

      <TablePanel label="Vulnérabilités détectées">
        {/* No toolbar (and no "· 0" counts) while no applicable analysis exists. */}
        {hasResults && !session.error && (
        <div className="mb-4 flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <FilterTabs<Filter>
            label="Filtrer par gravité"
            value={filter}
            options={filters}
            onChange={(next) => {
              setFilter(next);
              resetPage();
            }}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchField
              id="vulnerability-search"
              label="Rechercher par identifiant, résumé, dépendance ou projet"
              value={query}
              onChange={(next) => {
                setQuery(next);
                resetPage();
              }}
            />
            {projectOptions.length > 1 && (
              <div className="relative">
                <label htmlFor="vulnerability-project" className="sr-only">Filtrer par projet</label>
                <select id="vulnerability-project" value={projectFilter} onChange={(event) => { setProjectFilter(event.target.value); resetPage(); }} className={cn(pillSelect, "sm:w-[190px]")}>
                  <option value="all">Tous les projets</option>
                  {projectOptions.map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              </div>
            )}
            <div className="relative">
              <label htmlFor="vulnerability-sort" className="sr-only">Trier</label>
              <select id="vulnerability-sort" value={sort} onChange={(event) => { setSort(event.target.value as SortKey); resetPage(); }} className={cn(pillSelect, "sm:w-[180px]")}>
                {(Object.keys(sortLabels) as SortKey[]).map((key) => (
                  <option key={key} value={key}>Tri : {sortLabels[key]}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
          </div>
        </div>

)}

        {session.error ? (
          <LoadError error={session.error} onRetry={session.retry} retrying={session.retrying} />
        ) : session.loading ? (
          <LoadingRows label="Chargement des analyses enregistrées…" rows={4} />
        ) : (
          <>
            {/* Below 1024 px: one compact row per occurrence (same data, same actions). */}
            {rows.length > 0 && (
              <ul className="space-y-2 lg:hidden">
                {rows.map((row) => (
                  <li key={row.key} className="rounded-xl bg-background p-3.5 ring-1 ring-border">
                    <div className="flex items-start justify-between gap-3">
                      <SeverityChip level={row.level} raw={row.vulnerability.gravite} />
                      <RowActions row={row} onDetails={() => setDetails(row)} />
                    </div>
                    <button type="button" onClick={() => setDetails(row)} className="mt-2 block w-full text-left">
                      <span className="block truncate text-sm font-semibold">{row.vulnerability.id}</span>
                      {row.vulnerability.resume && <span className="block truncate text-xs text-muted-foreground">{row.vulnerability.resume}</span>}
                    </button>
                    <p className="mt-2 truncate text-xs text-foreground">{row.coordinates.artifactId} <span className="font-mono text-muted-foreground">{row.coordinates.version}</span></p>
                    <p className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{projectName(row)}</span>
                      <span className="flex-none">{formatDay(row.analysedAt)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {rows.length > 0 && (
              <div className="hidden lg:block">
                <table className="dash-table">
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th key={column || "actions"} scope="col">{column ? column : <span className="sr-only">Actions</span>}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.key}>
                        <td className="w-[118px]"><SeverityChip level={row.level} raw={row.vulnerability.gravite} /></td>
                        <td className="max-w-[300px]">
                          <button type="button" onClick={() => setDetails(row)} className="group block max-w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            <span className="block truncate text-[13px] font-semibold transition-colors group-hover:text-brand">{row.vulnerability.id}</span>
                            {row.vulnerability.resume && <span className="block truncate text-[11.5px] text-muted-foreground" title={row.vulnerability.resume}>{row.vulnerability.resume}</span>}
                          </button>
                        </td>
                        <DependencyCell row={row} />
                        <ProjectCell source={row.source} />
                        <td className="whitespace-nowrap text-muted-foreground" title={`Analyse du ${formatStamp(row.analysedAt)}`}>{formatDay(row.analysedAt)}</td>
                        <td className="w-[56px]"><RowActions row={row} onDetails={() => setDetails(row)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!hasResults ? (
              <div className="flex flex-col items-center px-4 py-12 text-center">
                <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><ShieldAlert className="size-5" /></span>
                <p className="font-medium text-foreground">Aucune analyse applicable</p>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  Aucun projet n’a d’analyse à jour avec ses dépendances actuelles : l’état de sécurité est inconnu, ce n’est pas « 0 vulnérabilité ».
                  Choisissez un projet avec « Analyser un projet » ou depuis{" "}
                  <Link to={appRoutes.projects} className="text-foreground underline underline-offset-4 hover:text-brand">Mes projets</Link>.
                </p>
              </div>
            ) : emptyMessage && rows.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-10 text-center">
                <p className="text-sm text-muted-foreground">{emptyMessage}</p>
                {(needle || filter !== "all" || projectFilter !== "all") && (
                  <button type="button" onClick={() => { setQuery(""); setFilter("all"); setProjectFilter("all"); resetPage(); }} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm text-foreground hover:bg-[hsl(var(--vv-control-active))]">
                    <X className="size-3.5" aria-hidden="true" /> Réinitialiser les filtres
                  </button>
                )}
              </div>
            ) : null}

            {hasResults && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>
                  {visible.length > 0 && `${currentPage * PAGE_SIZE + 1}–${Math.min(visible.length, (currentPage + 1) * PAGE_SIZE)} sur ${visible.length} · `}
                  Analyse la plus récente : {formatStamp(lastAnalysis)}
                  {(failed.length > 0 || clean.length > 0) && (
                    <>
                      {" · "}
                      {failed.length > 0 && <span className="text-warning">{plural(failed.length, "analyse impossible", "analyses impossibles")}</span>}
                      {failed.length > 0 && clean.length > 0 && ", "}
                      {clean.length > 0 && plural(clean.length, "dépendance sans avis", "dépendances sans avis")}
                    </>
                  )}
                </span>
                {pageCount > 1 && (
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label="Page précédente" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className="grid size-8 place-items-center rounded-lg bg-muted text-foreground hover:bg-[hsl(var(--vv-control-active))] disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                    <span className="text-foreground">Page {currentPage + 1} / {pageCount}</span>
                    <button type="button" aria-label="Page suivante" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)} className="grid size-8 place-items-center rounded-lg bg-muted text-foreground hover:bg-[hsl(var(--vv-control-active))] disabled:opacity-40"><ChevronRight className="size-4" /></button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </TablePanel>

      <DetailsPanel row={details} onClose={() => setDetails(null)} />
    </div>
  );
};

/** Maven coordinates in monospace, in the place of the reference's URL column. */
const DependencyCell = ({ row }: { row: ResultBase }) => (
  <td>
    <span className="flex items-center gap-2" title={`${row.coordinates.groupId}:${row.coordinates.artifactId}`}>
      <span className="min-w-0 max-w-[260px]">
        <span className="block truncate text-[13px] text-foreground">{row.coordinates.artifactId} <span className="font-mono text-[12px] font-semibold">{row.coordinates.version}</span></span>
        <span className="block truncate font-mono text-[10.5px] text-muted-foreground">{row.coordinates.groupId}</span>
      </span>
    </span>
  </td>
);

/** Blue link badge, as in the reference's project column. */
const ProjectCell = ({ source }: { source: ResultSource }) => (
  <td>
    {source.kind === "project" ? (
      <Link to={appRoutes.project(source.projetId)} className="flex items-center gap-2 transition-colors hover:text-brand">
        <span aria-hidden="true" className="grid size-6 flex-none place-items-center rounded-lg bg-brand/15 text-brand"><FolderGit2 className="size-3.5" /></span>
        <span className="max-w-[150px] truncate">{source.projetNom}</span>
      </Link>
    ) : (
      <span className="flex items-center gap-2 text-muted-foreground">
        <span aria-hidden="true" className="grid size-6 flex-none place-items-center rounded-lg bg-muted"><Package className="size-3.5" /></span>
        Analyse ponctuelle
      </span>
    )}
  </td>
);

const dependencyLink = ({ source, coordinates }: ResultBase) =>
  source.kind === "project" && source.dependencyId ? appRoutes.projectDependency(source.projetId, source.dependencyId) : appRoutes.analysesDependencyFor(coordinates);
const smartfixLink = ({ source, coordinates }: ResultBase) =>
  source.kind === "project" && source.dependencyId ? appRoutes.smartfixForDependency(source.projetId, source.dependencyId) : appRoutes.smartfixFor(coordinates);

/** "…" menu of a row, as in the reference (dark floating menu, icons on the right). */
const RowActions = ({ row, onDetails }: { row: VulnerabilityRow; onDetails: () => void }) => {
  const itemClassName = rowMenuItemClassName;
  return (
    <DropdownMenu modal={false}>
      <RowMenuTrigger label={`Actions pour ${row.vulnerability.id} (${row.coordinates.artifactId} ${row.coordinates.version})`} />
      <DropdownMenuContent align="end" sideOffset={6} className={rowMenuClassName}>
        <DropdownMenuItem onSelect={onDetails} className={itemClassName}>
          Voir les détails <Expand className="size-4 text-muted-foreground" />
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClassName}>
          <Link to={dependencyLink(row)}>Voir la dépendance <Package className="h-4 w-4 text-foreground/80" /></Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="mx-1 bg-border" />
        <DropdownMenuItem asChild className={itemClassName}>
          <Link to={smartfixLink(row)}>Rechercher des corrections <Wand2 className="h-4 w-4 text-foreground/80" /></Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const DetailField = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="mt-1 break-words text-sm text-foreground">{children}</dd>
  </div>
);

/** Everything the backend returned for one advisory (no invented CVSS score), with SmartFix at hand. */
const DetailsPanel = ({ row, onClose }: { row: VulnerabilityRow | null; onClose: () => void }) => (
  <Sheet open={row !== null} onOpenChange={(open) => !open && onClose()}>
    <SheetContent side="right" className="vulnverse-theme flex w-full flex-col gap-0 border-border bg-card p-0 text-foreground sm:max-w-[480px] sm:rounded-l-2xl [&>button]:hidden">
      {row && (
        <>
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
            <div className="min-w-0">
              <SeverityChip level={row.level} raw={row.vulnerability.gravite} />
              <SheetTitle className="mt-3 break-all text-xl font-semibold leading-tight">{row.vulnerability.id}</SheetTitle>
              <SheetDescription className="mt-1 text-sm text-foreground/80">{row.vulnerability.resume ?? "Résumé non fourni par la source."}</SheetDescription>
            </div>
            <button type="button" onClick={onClose} aria-label="Fermer les détails" className="grid size-9 flex-none place-items-center rounded-full transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-background p-4 ring-1 ring-border">
              <div className="col-span-2">
                <DetailField label="Dépendance"><span className="font-mono text-[13px]">{row.coordinates.groupId}:{row.coordinates.artifactId}</span></DetailField>
              </div>
              <DetailField label="Version"><span className="font-mono text-[13px]">{row.coordinates.version}</span></DetailField>
              <DetailField label="Projet">
                {row.source.kind === "project" ? (
                  <Link to={appRoutes.projectAnalysis(row.source.projetId)} className="underline-offset-4 hover:text-brand hover:underline" title="Ouvrir l’analyse et son historique">{row.source.projetNom}</Link>
                ) : "Analyse ponctuelle"}
              </DetailField>
              <DetailField label="Analyse du">{formatStamp(row.analysedAt)}</DetailField>
            </dl>
            {row.url && (
              <a href={row.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 break-all text-sm text-brand underline-offset-4 hover:underline">
                Référence officielle <ExternalLink className="h-3.5 w-3.5 flex-none" aria-hidden="true" /><span className="sr-only">(nouvel onglet)</span>
              </a>
            )}
            {/* The technical description (often long, in English, as provided by the source) stays folded. */}
            {row.vulnerability.details && (
              <details className="group rounded-xl ring-1 ring-border">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm text-foreground hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Description technique complète
                  <ChevronDown className="h-4 w-4 flex-none text-foreground/70 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="whitespace-pre-wrap break-words border-t border-border px-4 py-3 text-[13px] leading-relaxed text-foreground/75">{row.vulnerability.details}</p>
              </details>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-border px-6 py-4">
            <Link to={dependencyLink(row)} onClick={onClose} className="flex h-10 w-full flex-none items-center justify-center gap-2 rounded-xl bg-muted px-4 text-sm font-medium text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Package className="size-4" aria-hidden="true" /> Voir la dépendance
            </Link>
            <Link to={smartfixLink(row)} onClick={onClose} className="flex h-10 w-full flex-none items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Wand2 className="size-4" aria-hidden="true" /> Rechercher des corrections
            </Link>
          </div>
        </>
      )}
    </SheetContent>
  </Sheet>
);

export default Vulnerabilities;
