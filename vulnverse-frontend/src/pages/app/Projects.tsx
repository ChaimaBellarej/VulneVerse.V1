import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronDown, Expand, FolderGit2, FolderPlus, Pencil, SearchX, Trash2, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { appRoutes } from "@/components/app/navigation";
import { formatDate } from "@/components/app/motion";
import {
  cardClassName, FilterTabs, PageHeader, redButtonClassName, RowMenuTrigger, rowMenuClassName, rowMenuItemClassName, SearchField, SeverityChip,
} from "@/components/app/DashboardParts";
import { plural } from "@/components/app/dashboardFormat";
import { cn } from "@/lib/utils";
import DeleteProjectDialog from "@/components/projects/DeleteProjectDialog";
import EditProjectDialog from "@/components/projects/EditProjectDialog";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { latestPerProject, useHistoryDashboard, useStoredProjectAnalyses, type StoredProjectAnalysis } from "@/hooks/useAnalyses";
import { useAllDependencies } from "@/hooks/useDependencies";
import { useProjects } from "@/hooks/useProjects";
import { severityLevel } from "@/lib/severity";
import type { Projet } from "@/lib/graphql/projects";
import type { SeverityLevel } from "@/types/vulnverse";

/**
 * "Mes projets", in the Smart Home card and pill vocabulary of the Dashboard: the user's real projects
 * (listerProjets, listerDependancesProjet) with the state of their saved analyses (tableauAnalyses, MySQL history).
 * One main action per project according to that state; view, edit and delete (with confirmation) in its "…" menu.
 * Nothing is analysed from here.
 */

type SortKey = "date-desc" | "date-asc" | "name-asc" | "name-desc";
type AnalysisState = "current" | "outdated" | "none";
type Filter = "all" | "empty" | "toAnalyse" | "outdated" | "current";
type SeverityCounts = Record<SeverityLevel, number>;
type Row = {
  project: Projet;
  dependencyCount: number | null;
  state: AnalysisState;
  /** Date and outcome of the most recent saved analysis, current or not. */
  last: { date: number; etat: string } | null;
  /** The applicable analysis and its advisories by severity. */
  analysis: StoredProjectAnalysis | null;
  severities: SeverityCounts | null;
};

const sortLabels: Record<SortKey, string> = {
  "date-desc": "Plus récents",
  "date-asc": "Plus anciens",
  "name-asc": "Nom · A → Z",
  "name-desc": "Nom · Z → A",
};

const time = (project: Projet) => new Date(project.dateCreation).getTime() || 0;

const compare: Record<SortKey, (a: Projet, b: Projet) => number> = {
  "date-desc": (a, b) => time(b) - time(a) || a.nom.localeCompare(b.nom, "fr"),
  "date-asc": (a, b) => time(a) - time(b) || a.nom.localeCompare(b.nom, "fr"),
  "name-asc": (a, b) => a.nom.localeCompare(b.nom, "fr") || time(a) - time(b),
  "name-desc": (a, b) => b.nom.localeCompare(a.nom, "fr") || time(a) - time(b),
};

const stateBadge: Record<AnalysisState, { label: string; title: string; className: string }> = {
  current: { label: "À jour", title: "Analyse enregistrée, à jour avec les dépendances du projet", className: "" },
  outdated: { label: "À réanalyser", title: "Les dépendances ont changé depuis la dernière analyse", className: "!text-warning" },
  none: { label: "Non analysé", title: "Aucune analyse enregistrée", className: "!text-muted-foreground" },
};

/** Outcome of a saved analysis other than a complete one, as the backend reports it. */
const outcomeLabel = (etat: string) => (etat === "PARTIELLE" ? "partielle" : etat === "ECHOUEE" ? "échouée" : null);

const matchesFilter = (row: Row, filter: Filter) => {
  switch (filter) {
    case "empty":
      return row.dependencyCount === 0;
    case "toAnalyse":
      return row.state === "none" && (row.dependencyCount ?? 0) > 0;
    case "outdated":
      return row.state === "outdated";
    case "current":
      return row.state === "current";
    default:
      return true;
  }
};

const Projects = () => {
  const { data, isPending, isError, error, refetch, isFetching } = useProjects();
  const dependenciesQuery = useAllDependencies();
  const dashboard = useHistoryDashboard();
  const storedAnalyses = useStoredProjectAnalyses();
  const [searchParams] = useSearchParams();
  const searched = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(searched);
  // The top bar's search lands here with ?q=…; a new search replaces the current filter.
  useEffect(() => setQuery(searched), [searched]);
  const [sort, setSort] = useState<SortKey>("date-desc");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Projet | null>(null);
  const [deleting, setDeleting] = useState<Projet | null>(null);

  const rows = useMemo<Row[]>(() => {
    const latest = latestPerProject(storedAnalyses);
    return (data ?? []).map((project) => {
      const dependencies = dependenciesQuery.data?.filter((dependency) => dependency.projetId === project.id);
      const analysis = latest.find((stored) => stored.projetId === project.id) ?? null;
      const status = dashboard.data?.projets.find((item) => item.projetId === project.id);
      const derniere = status?.derniere ?? null;
      const state: AnalysisState = analysis ? "current" : derniere ? "outdated" : "none";
      let severities: SeverityCounts | null = null;
      if (analysis && analysis.result.nombreAnalysees > 0) {
        severities = { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 };
        for (const item of analysis.result.resultats) {
          for (const vulnerability of item.analyse?.vulnerabilites ?? []) severities[severityLevel(vulnerability.gravite)] += 1;
        }
      }
      return {
        project,
        dependencyCount: dependencies ? dependencies.length : null,
        state,
        last: derniere ? { date: Date.parse(derniere.dateAnalyse), etat: derniere.etat } : null,
        analysis: state === "current" ? analysis : null,
        severities,
      };
    });
  }, [data, dependenciesQuery.data, dashboard.data, storedAnalyses]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      empty: rows.filter((row) => matchesFilter(row, "empty")).length,
      toAnalyse: rows.filter((row) => matchesFilter(row, "toAnalyse")).length,
      outdated: rows.filter((row) => matchesFilter(row, "outdated")).length,
      current: rows.filter((row) => matchesFilter(row, "current")).length,
    }),
    [rows],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows
      .filter((row) => matchesFilter(row, filter))
      .filter((row) => !needle || `${row.project.nom} ${row.project.description ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => compare[sort](a.project, b.project));
  }, [rows, query, sort, filter]);

  const filterOptions: { id: Filter; label: string; title?: string }[] = [
    { id: "all", label: `Tous · ${counts.all}` },
    { id: "toAnalyse", label: `À analyser · ${counts.toAnalyse}`, title: "Projets avec des dépendances, jamais analysés" },
    { id: "outdated", label: `À réanalyser · ${counts.outdated}`, title: "Dépendances modifiées depuis la dernière analyse" },
    { id: "current", label: `À jour · ${counts.current}`, title: "Analyse applicable aux dépendances actuelles" },
    { id: "empty", label: `Sans dépendance · ${counts.empty}`, title: "Aucun pom.xml importé ni dépendance ajoutée" },
  ];
  const historyReady = Boolean(dashboard.data) && Boolean(dependenciesQuery.data);
  const filtered = query.trim() !== "" || filter !== "all";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mes projets"
        subtitle="Vos projets Java, leurs dépendances Maven et l’état de leurs analyses."
        action={
          <Link to={appRoutes.newProject} className={cn(redButtonClassName, "self-start")}>
            <FolderPlus className="size-4" aria-hidden="true" /> Nouveau projet
          </Link>
        }
      />

      <section aria-label="Projets" className={cn(cardClassName, "p-4 sm:p-5")}>
        <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {historyReady && rows.length > 0 ? (
            <FilterTabs<Filter> label="Filtrer par état" value={filter} options={filterOptions} onChange={setFilter} />
          ) : (
            <h2 className="text-sm font-semibold text-foreground">{data ? plural(rows.length, "projet", "projets") : "Projets"}</h2>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchField id="project-search" label="Rechercher un projet par son nom ou sa description" value={query} onChange={setQuery} />
            <div className="relative">
              <label htmlFor="project-sort" className="sr-only">Trier les projets</label>
              <select
                id="project-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
                className="h-10 w-full appearance-none rounded-full border border-border bg-background pl-4 pr-9 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-[170px]"
              >
                {(Object.keys(sortLabels) as SortKey[]).map((key) => (
                  <option key={key} value={key}>{sortLabels[key]}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
          </div>
        </div>

        {(dashboard.isError || dependenciesQuery.isError) && !isError && (
          <p role="alert" className="mb-3 rounded-xl bg-warning/10 px-3 py-2 text-xs text-warning">
            {dashboard.isError ? "L’historique des analyses n’a pas pu être chargé : l’état des projets est indisponible." : "Les dépendances n’ont pas pu être chargées : leurs nombres sont indisponibles."}{" "}
            <button type="button" onClick={() => void (dashboard.isError ? dashboard.refetch() : dependenciesQuery.refetch())} className="underline underline-offset-2">Réessayer</button>
          </p>
        )}

        {isPending ? (
          <LoadingRows label="Chargement de vos projets…" rows={4} />
        ) : isError ? (
          <LoadError error={error} onRetry={() => void refetch()} retrying={isFetching} />
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand text-white"><FolderPlus className="size-5" /></span>
            <p className="font-medium text-foreground">Aucun projet pour le moment</p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">Créez votre premier projet, puis importez son pom.xml pour analyser ses dépendances.</p>
            <Link to={appRoutes.newProject} className={cn(redButtonClassName, "mt-5")}><FolderPlus className="size-4" aria-hidden="true" /> Nouveau projet</Link>
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <SearchX className="mb-3 size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-foreground">{query.trim() ? `Aucun projet ne correspond à « ${query.trim()} »` : "Aucun projet dans cet état."}</p>
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm text-foreground hover:bg-[hsl(var(--vv-control-active))]"
              >
                <X className="size-3.5" aria-hidden="true" /> Afficher tous les projets
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Below 1280 px (phones, tablets, small laptops with the sidebar): one compact card per project. */}
            <ul className="grid gap-3 sm:grid-cols-2 xl:hidden">
              {visible.map((row) => (
                <li key={row.project.id} className="flex flex-col rounded-2xl bg-card p-4 shadow-sm ring-1 ring-border">
                  <div className="flex items-start justify-between gap-2">
                    <ProjectName row={row} />
                    <ProjectMenu row={row} onEdit={setEditing} onDelete={setDeleting} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <StateTag row={row} />
                    <Severities severities={row.severities} />
                    <span className="ml-auto">{row.dependencyCount === null ? "—" : plural(row.dependencyCount, "dépendance", "dépendances")}</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{lastAnalysisText(row)}</p>
                  <div className="mt-auto pt-3"><MainAction row={row} block /></div>
                </li>
              ))}
            </ul>

            <div className="hidden xl:block">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th scope="col">Projet</th>
                    <th scope="col" className="w-[120px]">Dépendances</th>
                    <th scope="col">État</th>
                    <th scope="col">Dernière analyse</th>
                    <th scope="col" className="hidden xl:table-cell">Créé le</th>
                    <th scope="col" className="w-[230px]"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={row.project.id}>
                      <td className="max-w-[320px]"><ProjectName row={row} /></td>
                      <td className="whitespace-nowrap font-semibold">{row.dependencyCount === null ? <span className="text-muted-foreground">—</span> : row.dependencyCount.toLocaleString("fr-FR")}</td>
                      <td>
                        <span className="flex flex-wrap items-center gap-1.5">
                          <StateTag row={row} />
                          <Severities severities={row.severities} />
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-muted-foreground">{lastAnalysisText(row, true)}</td>
                      <td className="hidden whitespace-nowrap text-muted-foreground xl:table-cell">{formatDate(row.project.dateCreation)}</td>
                      <td>
                        <span className="flex items-center justify-end gap-2">
                          <MainAction row={row} />
                          <ProjectMenu row={row} onEdit={setEditing} onDelete={setDeleting} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-xs text-muted-foreground">
              {visible.length === rows.length ? plural(rows.length, "projet", "projets") : `${visible.length} sur ${plural(rows.length, "projet", "projets")}`}
            </p>
          </>
        )}
      </section>

      <EditProjectDialog project={editing} onOpenChange={(open) => !open && setEditing(null)} />
      <DeleteProjectDialog project={deleting} onOpenChange={(open) => !open && setDeleting(null)} onDeleted={() => setDeleting(null)} />
    </div>
  );
};

/* ---------- Row parts ---------- */

const ProjectName = ({ row }: { row: Row }) => (
  <Link to={appRoutes.project(row.project.id)} className="group flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <span aria-hidden="true" className="grid size-8 flex-none place-items-center rounded-xl bg-brand text-white">
      <FolderGit2 className="size-4" />
    </span>
    <span className="min-w-0">
      <span className="block truncate text-sm font-semibold text-foreground transition-colors group-hover:text-brand">{row.project.nom}</span>
      {row.project.description && <span className="block truncate text-xs text-muted-foreground" title={row.project.description}>{row.project.description}</span>}
    </span>
  </Link>
);

const StateTag = ({ row }: { row: Row }) => {
  const outcome = row.last ? outcomeLabel(row.last.etat) : null;
  return (
    <>
      <span className={cn("dash-tag", stateBadge[row.state].className)} title={stateBadge[row.state].title}>{stateBadge[row.state].label}</span>
      {outcome && row.state === "current" && <span className="dash-tag !text-warning" title="Certaines dépendances n’ont pas pu être analysées">Analyse {outcome}</span>}
    </>
  );
};

/** Date of the most recent saved analysis, or a dash. */
const lastAnalysisText = (row: Row, short = false) => {
  if (!row.last || Number.isNaN(row.last.date)) return short ? "—" : "Aucune analyse enregistrée";
  const stamp = new Date(row.last.date).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return short ? stamp : `Dernière analyse : ${stamp}`;
};

/** Severity chips of the applicable analysis; "Aucun avis" when it reported none. */
const Severities = ({ severities }: { severities: SeverityCounts | null }) => {
  if (!severities) return null;
  const other = severities.medium + severities.low + severities.unknown;
  const total = severities.critical + severities.high + other;
  if (total === 0) return <span className="dash-tag" title="Aucun avis connu signalé : ce n’est pas une garantie d’absence de faille">Aucun avis</span>;
  return (
    <span className="flex items-center gap-1.5" title={plural(total, "vulnérabilité", "vulnérabilités")}>
      {severities.critical > 0 && <SeverityChip level="critical">{severities.critical}</SeverityChip>}
      {severities.high > 0 && <SeverityChip level="high">{severities.high}</SeverityChip>}
      {other > 0 && <SeverityChip level="medium">{other}</SeverityChip>}
    </span>
  );
};

/**
 * One main action per project: import a pom.xml into an empty project, analyse or re-analyse one without an
 * applicable analysis, otherwise open the saved results. Links only: the analysis starts on its own page.
 */
const MainAction = ({ row, block = false }: { row: Row; block?: boolean }) => {
  const { id } = row.project;
  const step =
    row.dependencyCount === null
      ? null
      : row.dependencyCount === 0
        ? { to: appRoutes.projectPom(id), label: "Importer un POM", primary: true }
        : row.state === "current"
          ? { to: appRoutes.projectAnalysis(id), label: "Voir les résultats", primary: false }
          : { to: appRoutes.projectAnalysis(id), label: row.state === "outdated" ? "Réanalyser" : "Analyser", primary: true };
  if (!step) return <span className="text-muted-foreground">—</span>;
  return (
    <Link
      to={step.to}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        block ? "w-full" : "min-w-[150px]",
        step.primary ? "bg-brand text-brand-foreground hover:bg-brand/90" : "bg-muted text-foreground hover:bg-[hsl(var(--vv-control-active))]",
      )}
    >
      {step.label} <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
};

/** Secondary actions: open, edit, delete (the deletion asks for confirmation in its own dialog). */
const ProjectMenu = ({ row, onEdit, onDelete }: { row: Row; onEdit: (project: Projet) => void; onDelete: (project: Projet) => void }) => (
  <DropdownMenu modal={false}>
    <RowMenuTrigger label={`Actions pour le projet ${row.project.nom}`} />
    <DropdownMenuContent align="end" sideOffset={6} className={rowMenuClassName}>
      <DropdownMenuItem asChild className={rowMenuItemClassName}>
        <Link to={appRoutes.project(row.project.id)}>Consulter le projet <Expand className="size-4 text-muted-foreground" /></Link>
      </DropdownMenuItem>
      <DropdownMenuItem className={rowMenuItemClassName} onSelect={() => onEdit(row.project)}>
        Modifier <Pencil className="size-4 text-muted-foreground" />
      </DropdownMenuItem>
      <DropdownMenuSeparator className="mx-1 bg-border" />
      <DropdownMenuItem className={cn(rowMenuItemClassName, "text-danger focus:text-danger")} onSelect={() => onDelete(row.project)}>
        Supprimer <Trash2 className="size-4" />
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

export default Projects;
