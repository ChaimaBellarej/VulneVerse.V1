import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ArrowRight, Expand, FileCode2, FolderGit2, FolderPlus, Plus, ShieldAlert, Wand2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { cardClassName, RowMenuTrigger, rowMenuClassName, rowMenuItemClassName, SeverityChip } from "@/components/app/DashboardParts";
import { formatDay, formatStamp, plural } from "@/components/app/dashboardFormat";
import { reveal } from "@/components/app/motion";
import { appRoutes } from "@/components/app/navigation";
import { useSession } from "@/auth/sessionContext";
import { useProjects } from "@/hooks/useProjects";
import { useAllDependencies } from "@/hooks/useDependencies";
import { useHistoryDashboard, latestPerProject, useStoredProjectAnalyses, type StoredProjectAnalysis } from "@/hooks/useAnalyses";
import { severityLevel } from "@/lib/severity";
import type { Projet } from "@/lib/graphql/projects";
import type { SeverityLevel } from "@/types/vulnverse";
import { cn } from "@/lib/utils";

/**
 * "Vue d’ensemble", composed like the Smart Home template's main dashboard: the gradient welcome card,
 * then a 3-column grid (recent projects as room cards + analysis gauge; severity bars + dependencies to fix).
 * Every figure comes from the user's real data: listerProjets, listerDependancesProjet and the saved analyses of
 * tableauAnalyses (MySQL history). This page never launches an analysis. Unknown → "—", never 0.
 */

type AnalysisState = "current" | "outdated" | "none";
type SeverityCounts = Record<SeverityLevel, number>;
type Row = {
  project: Projet;
  dependencyCount: number | null;
  state: AnalysisState;
  analysis: StoredProjectAnalysis | null;
  /** Advisories of the current analysis by severity; null without a current analysis. */
  severities: SeverityCounts | null;
};
type ExposedDependency = { key: string; projectId: string; projectName: string; dependencyId: string | null; artifactId: string; groupId: string; version: string; severities: SeverityCounts; total: number };

const RECENT_COUNT = 6;
const emptyCounts = (): SeverityCounts => ({ critical: 0, high: 0, medium: 0, low: 0, unknown: 0 });

/** Parses the backend's dateCreation (ISO date or date-time); falls back to the raw text. */
const formatCreation = (value: string) => {
  const time = Date.parse(value);
  return Number.isNaN(time) ? value : formatDay(time);
};

const stateBadge: Record<AnalysisState, { label: string; title: string; className: string }> = {
  current: { label: "Analysé", title: "Analyse enregistrée, à jour avec les dépendances du projet", className: "" },
  outdated: { label: "À réanalyser", title: "Les dépendances ont changé depuis la dernière analyse", className: "!text-warning" },
  none: { label: "Non analysé", title: "Aucune analyse enregistrée", className: "!text-muted-foreground" },
};

/** Bar colours of the severity chart: red for security alerts, then orange, amber and greys. */
const severityBars: { level: SeverityLevel; label: string; fill: string }[] = [
  { level: "critical", label: "Critique", fill: "hsl(var(--danger))" },
  { level: "high", label: "Élevée", fill: "hsl(28 100% 52%)" },
  { level: "medium", label: "Moyenne", fill: "hsl(40 95% 55%)" },
  { level: "low", label: "Faible", fill: "hsl(var(--muted-foreground))" },
  { level: "unknown", label: "Inconnue", fill: "hsl(var(--muted-foreground) / .45)" },
];

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

const Dashboard = () => {
  const { user } = useSession();
  const projectsQuery = useProjects();
  const dependenciesQuery = useAllDependencies();
  const dashboard = useHistoryDashboard();
  const storedAnalyses = useStoredProjectAnalyses();

  const rows = useMemo<Row[]>(() => {
    const latest = latestPerProject(storedAnalyses);
    return [...(projectsQuery.data ?? [])]
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
      .map((project) => {
        const dependencies = dependenciesQuery.data?.filter((dependency) => dependency.projetId === project.id);
        const analysis = latest.find((stored) => stored.projetId === project.id) ?? null;
        const status = dashboard.data?.projets.find((item) => item.projetId === project.id);
        const state: AnalysisState = analysis ? "current" : status?.derniere ? "outdated" : "none";
        let severities: SeverityCounts | null = null;
        if (analysis && analysis.result.nombreAnalysees > 0) {
          severities = emptyCounts();
          for (const item of analysis.result.resultats) {
            for (const vulnerability of item.analyse?.vulnerabilites ?? []) severities[severityLevel(vulnerability.gravite)] += 1;
          }
        }
        return { project, dependencyCount: dependencies ? dependencies.length : null, state, analysis: state === "current" ? analysis : null, severities };
      });
  }, [projectsQuery.data, dependenciesQuery.data, storedAnalyses, dashboard.data]);

  /** Advisories of the current (applicable) analyses, by severity, and the dependencies they concern. */
  const { totals, exposed } = useMemo(() => {
    const counts = emptyCounts();
    const list: ExposedDependency[] = [];
    rows.forEach((row) => {
      if (!row.analysis) return;
      row.analysis.result.resultats.forEach((item, index) => {
        const vulnerabilities = item.analyse?.vulnerabilites ?? [];
        if (!vulnerabilities.length) return;
        const severities = emptyCounts();
        vulnerabilities.forEach((vulnerability) => {
          const level = severityLevel(vulnerability.gravite);
          severities[level] += 1;
          counts[level] += 1;
        });
        const { dependance } = item;
        list.push({
          key: `${row.project.id}-${dependance.id ?? index}`,
          projectId: row.project.id,
          projectName: row.project.nom,
          dependencyId: dependance.id ?? null,
          groupId: dependance.groupId,
          artifactId: dependance.artifactId,
          version: dependance.version,
          severities,
          total: vulnerabilities.length,
        });
      });
    });
    list.sort((a, b) => b.severities.critical - a.severities.critical || b.severities.high - a.severities.high || b.total - a.total);
    return { totals: counts, exposed: list };
  }, [rows]);

  const projectCount = projectsQuery.data?.length ?? null;
  const current = rows.filter((row) => row.state === "current").length;
  const outdated = rows.filter((row) => row.state === "outdated").length;
  const never = rows.filter((row) => row.state === "none").length;
  const vulnerabilities = dashboard.data?.nombreAvisObserves ?? null;
  const toExamine = dashboard.data ? dashboard.data.dependancesSignalees + dashboard.data.dependancesNonEvaluees : null;
  const loading = projectsQuery.isPending || dashboard.isPending;
  const loadError = projectsQuery.isError ? projectsQuery : dashboard.isError ? dashboard : null;

  return (
    <div className="space-y-5">
      <WelcomeCard
        name={user ? firstName(user.nom) : ""}
        vulnerabilities={vulnerabilities}
        analysed={current}
        projectCount={projectCount}
        tiles={[
          { label: "Projets", value: dashboard.data?.nombreProjets ?? projectCount, caption: "Enregistrés sur votre compte" },
          { label: "Dépendances", value: dashboard.data?.nombreDependances ?? null, caption: projectCount === null ? "Chargement…" : `Réparties sur ${plural(projectCount, "projet", "projets")}` },
          { label: "Analyses à jour", value: loading ? null : current, suffix: projectCount ? `/${projectCount}` : undefined, caption: "Projets dont l’analyse est applicable" },
          { label: "À examiner", value: toExamine, caption: toExamine === null ? "Aucune analyse disponible" : "Dépendances avec avis ou non évaluées" },
        ]}
      />

      {loadError ? (
        <section className={cardClassName}>
          <LoadError error={loadError.error} onRetry={() => void loadError.refetch()} retrying={loadError.isFetching} />
        </section>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            {/* Recent projects: the "Rooms" card of the template. */}
            <motion.section {...reveal(1)} aria-labelledby="recent-projects" className={cn(cardClassName, "lg:col-span-2")}>
              <CardHeader id="recent-projects" title="Projets récents">
                <Link to={appRoutes.projects} className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
                  Tous les projets <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </CardHeader>
              {dependenciesQuery.isError && (
                <p role="alert" className="mb-3 text-xs text-warning">
                  Les dépendances n’ont pas pu être chargées : leurs nombres sont indisponibles.{" "}
                  <button type="button" onClick={() => void dependenciesQuery.refetch()} className="underline underline-offset-2">Réessayer</button>
                </p>
              )}
              {loading ? (
                <LoadingRows label="Chargement de vos projets…" rows={3} />
              ) : rows.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-10 text-center">
                  <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand text-white"><FolderPlus className="size-5" /></span>
                  <p className="font-medium text-foreground">Aucun projet pour le moment</p>
                  <p className="mt-2 max-w-sm text-sm text-muted-foreground">Créez un projet, importez son pom.xml puis lancez l’analyse de ses dépendances Maven.</p>
                  <Link to={appRoutes.newProject} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-brand-foreground hover:bg-brand/90">
                    <Plus className="size-4" aria-hidden="true" /> Nouveau projet
                  </Link>
                </div>
              ) : (
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {rows.slice(0, RECENT_COUNT).map((row, index) => (
                    // Phones show the three most recent ones, to keep the page short.
                    <li key={row.project.id} className={index >= 3 ? "hidden sm:block" : undefined}><ProjectCard row={row} /></li>
                  ))}
                </ul>
              )}
            </motion.section>

            {/* Analysis state: the gauge of the template's energy widget. */}
            <motion.section {...reveal(2)} aria-labelledby="analysis-state" className={cn(cardClassName, "flex flex-col")}>
              <CardHeader id="analysis-state" title="État des analyses" />
              <div className="flex flex-1 flex-col items-center justify-center">
                <Gauge value={projectCount ? Math.round((current / projectCount) * 100) : null} label="des projets ont une analyse à jour" />
                <div className="mt-2 grid w-full grid-cols-3 gap-2 text-center">
                  <StateCount label="À jour" value={loading ? null : current} />
                  <StateCount label="À réanalyser" value={loading ? null : outdated} tone="text-warning" />
                  <StateCount label="Jamais" value={loading ? null : never} />
                </div>
              </div>
            </motion.section>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {/* Severity distribution: the bar chart of the template. */}
            <motion.section {...reveal(3)} aria-labelledby="severity-chart" className={cn(cardClassName, "min-w-0 lg:col-span-2")}>
              <CardHeader id="severity-chart" title="Vulnérabilités par gravité">
                <span className="text-xs text-muted-foreground">Analyses à jour uniquement</span>
              </CardHeader>
              <SeverityChart totals={totals} empty={!loading && current === 0} />
            </motion.section>

            {/* Dependencies to fix first: the side list of the template. */}
            <motion.section {...reveal(4)} aria-labelledby="exposed-dependencies" className={cardClassName}>
              <CardHeader id="exposed-dependencies" title="Dépendances à corriger">
                <Link to={appRoutes.vulnerabilities} className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
                  Tout voir <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </CardHeader>
              {exposed.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {current === 0 ? "Analysez un projet pour voir ses dépendances vulnérables." : "Aucune vulnérabilité signalée par les analyses à jour. Ce n’est pas une preuve d’absence de faille."}
                </p>
              ) : (
                <ul className="space-y-2">
                  {exposed.slice(0, 4).map((item) => (
                    <li key={item.key}>
                      <ExposedRow item={item} />
                    </li>
                  ))}
                </ul>
              )}
            </motion.section>
          </div>
        </>
      )}
    </div>
  );
};

/* ---------- Template blocks, fed with VulnVerse data ---------- */

type Tile = { label: string; value: number | null; suffix?: string; caption: string };

/** The template's gradient welcome card; the right-hand illustration is replaced by the four key figures. */
const WelcomeCard = ({ name, vulnerabilities, analysed, projectCount, tiles }: { name: string; vulnerabilities: number | null; analysed: number; projectCount: number | null; tiles: Tile[] }) => (
  <motion.section {...reveal(0)} aria-labelledby="welcome-title" className="relative overflow-hidden rounded-3xl bg-sidebar-gradient p-6 text-white">
    <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="max-w-xl lg:w-1/2">
        <h1 id="welcome-title" className="text-balance text-3xl font-semibold">Bonjour{name ? `, ${name}` : ""}</h1>
        <p className="mt-2 text-sm leading-6 text-white/90">Gardez une vision claire de vos projets Java et de la sécurité de leurs dépendances Maven.</p>
        <div className="mt-4 flex items-center gap-4 rounded-2xl bg-white/10 px-4 py-3 text-sm">
          <span className="text-2xl font-semibold tabular-nums">{vulnerabilities === null ? "—" : vulnerabilities.toLocaleString("fr-FR")}</span>
          <div className="min-w-0">
            <div className="font-medium">Vulnérabilités signalées</div>
            <div className="text-white/80">
              {vulnerabilities === null || projectCount === null ? "Aucune analyse disponible" : `Dans ${plural(analysed, "analyse à jour", "analyses à jour")} sur ${plural(projectCount, "projet", "projets")}`}
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={appRoutes.newProject} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-brand transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80">
            <Plus className="size-4" aria-hidden="true" /> Nouveau projet
          </Link>
          <Link to={appRoutes.vulnerabilities} className="inline-flex items-center gap-2 rounded-xl bg-white/20 px-4 py-2 text-sm font-medium transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80">
            <ShieldAlert className="size-4" aria-hidden="true" /> Voir les vulnérabilités
          </Link>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:w-1/2">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl bg-white/10 p-4">
            <dt className="text-xs font-medium text-white/80">{tile.label}</dt>
            <dd className="mt-1">
              <span className="text-3xl font-semibold tabular-nums" aria-label={tile.value === null ? "Non disponible" : undefined}>
                {tile.value === null ? "—" : tile.value.toLocaleString("fr-FR")}
              </span>
              {tile.value !== null && tile.suffix && <span className="text-base text-white/70">{tile.suffix}</span>}
              <span className="mt-1 block truncate text-xs text-white/75" title={tile.caption}>{tile.caption}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-white/10 blur-2xl" />
  </motion.section>
);

const CardHeader = ({ id, title, children }: { id: string; title: string; children?: ReactNode }) => (
  <div className="mb-3 flex items-center justify-between gap-3">
    <h2 id={id} className="text-sm font-semibold text-foreground">{title}</h2>
    {children}
  </div>
);

/** A project in the template's room card: brand icon tile, title, "…" menu, then state and next action. */
const ProjectCard = ({ row }: { row: Row }) => {
  const { project } = row;
  return (
    <article className="flex h-full flex-col rounded-2xl bg-card p-4 shadow-sm ring-1 ring-border">
      <div className="mb-2 flex items-start justify-between gap-2">
        <Link to={appRoutes.project(project.id)} className="group flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span aria-hidden="true" className="grid size-8 flex-none place-items-center rounded-xl bg-brand text-white">
            <FolderGit2 className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-foreground transition-colors group-hover:text-brand">{project.nom}</span>
            <span className="block truncate text-[11px] text-muted-foreground" title={`Créé le ${formatCreation(project.dateCreation)}`}>
              {row.dependencyCount === null ? "—" : plural(row.dependencyCount, "dépendance", "dépendances")}
            </span>
          </span>
        </Link>
        <ProjectActions row={row} />
      </div>
      <div className="mb-3 flex min-h-[25px] flex-wrap items-center gap-1.5">
        <span className={cn("dash-tag", stateBadge[row.state].className)} title={row.analysis ? `${stateBadge[row.state].title} — ${formatStamp(row.analysis.analysedAt)}` : stateBadge[row.state].title}>
          {stateBadge[row.state].label}
        </span>
        <VulnerabilitySummary severities={row.severities} />
      </div>
      <div className="mt-auto"><NextStep row={row} /></div>
    </article>
  );
};

/**
 * The project's next action: import a pom.xml into an empty project, analyse one whose dependencies have no
 * current result, otherwise open its saved results. Only links: nothing runs from the dashboard.
 */
const NextStep = ({ row }: { row: Row }) => {
  const { id } = row.project;
  const step =
    row.dependencyCount === null
      ? null
      : row.dependencyCount === 0
        ? { to: appRoutes.projectPom(id), label: "Importer un POM", primary: true }
        : row.state === "current"
          ? { to: appRoutes.projectAnalysis(id), label: "Voir les résultats", primary: false }
          : { to: appRoutes.projectAnalysis(id), label: row.state === "outdated" ? "Réanalyser" : "Analyser", primary: true };
  if (!step) return <span className="block rounded-xl bg-muted py-2 text-center text-sm text-muted-foreground">—</span>;
  return (
    <Link
      to={step.to}
      className={cn(
        "flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        step.primary ? "bg-brand text-brand-foreground hover:bg-brand/90" : "bg-muted text-foreground hover:bg-[hsl(var(--vv-control-active))]",
      )}
    >
      {step.label} <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
};

/** Severity chips of a current analysis; nothing without one, "Aucun avis" when it reported none. */
const VulnerabilitySummary = ({ severities }: { severities: SeverityCounts | null }) => {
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

/** "…" menu: secondary actions only (the next step has its own button). */
const ProjectActions = ({ row }: { row: Row }) => (
  <DropdownMenu modal={false}>
    <RowMenuTrigger label={`Actions pour le projet ${row.project.nom}`} />
    <DropdownMenuContent align="end" sideOffset={6} className={rowMenuClassName}>
      <DropdownMenuItem asChild className={rowMenuItemClassName}>
        <Link to={appRoutes.project(row.project.id)}>Voir le projet <Expand className="size-4 text-muted-foreground" /></Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className={rowMenuItemClassName}>
        <Link to={appRoutes.projectPom(row.project.id)}>Importer un pom.xml <FileCode2 className="size-4 text-muted-foreground" /></Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator className="mx-1 bg-border" />
      <DropdownMenuItem asChild className={rowMenuItemClassName}>
        <Link to={appRoutes.projectSmartFix(row.project.id)}>Corrections SmartFix <Wand2 className="size-4 text-muted-foreground" /></Link>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

/** The template's 270° gauge (energy widget), in the brand colour; null shows "—". */
const Gauge = ({ value, label }: { value: number | null; label: string }) => {
  const radius = 85;
  const circumference = 2 * Math.PI * radius;
  const arc = (270 / 360) * circumference;
  const offset = arc - ((value ?? 0) / 100) * arc;
  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 220 220" className="size-40" role="img" aria-label={value === null ? "Non disponible" : `${value} % ${label}`}>
        <g transform="translate(110,110) rotate(135)">
          <circle r={radius} className="stroke-muted" strokeWidth={16} strokeDasharray={`${arc} ${circumference}`} fill="none" />
          {value !== null && value > 0 && (
            <circle r={radius} stroke="hsl(var(--brand))" strokeWidth={16} strokeLinecap="round" strokeDasharray={`${arc} ${circumference}`} strokeDashoffset={offset} fill="none" />
          )}
        </g>
        <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" className="fill-foreground text-3xl font-semibold">
          {value === null ? "—" : `${value}%`}
        </text>
      </svg>
      <figcaption className="-mt-4 text-center text-xs text-muted-foreground">{label}</figcaption>
    </figure>
  );
};

const StateCount = ({ label, value, tone }: { label: string; value: number | null; tone?: string }) => (
  <div className="rounded-xl bg-muted px-2 py-2">
    <p className={cn("text-lg font-semibold tabular-nums text-foreground", tone)}>{value === null ? "—" : value}</p>
    <p className="truncate text-[11px] text-muted-foreground">{label}</p>
  </div>
);

/** Advisories by severity (template bar chart: rounded bars, no axis line); counts only what the backend reported. */
const SeverityChart = ({ totals, empty }: { totals: SeverityCounts; empty: boolean }) => {
  const data = severityBars.map((bar) => ({ ...bar, value: totals[bar.level] }));
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (empty || total === 0) {
    return (
      <p className="flex h-44 items-center justify-center px-6 text-center text-sm text-muted-foreground">
        {empty ? "Aucune analyse à jour : lancez l’analyse d’un projet depuis sa fiche." : "Aucune vulnérabilité signalée par les analyses à jour."}
      </p>
    );
  }
  return (
    <div className="h-44 w-full" role="img" aria-label={`Vulnérabilités par gravité : ${data.map((item) => `${item.label} ${item.value}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barCategoryGap="28%" margin={{ top: 22, right: 4, bottom: 0, left: 4 }}>
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
          <YAxis hide allowDecimals={false} />
          <Bar dataKey="value" radius={[6, 6, 6, 6]} isAnimationActive={false}>
            {data.map((item) => <Cell key={item.level} fill={item.fill} />)}
            <LabelList dataKey="value" position="top" className="fill-foreground text-xs font-medium" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

/** A dependency with advisories, its project and a link to SmartFix for the saved dependency. */
const ExposedRow = ({ item }: { item: ExposedDependency }) => (
  <div className="flex items-center gap-3 rounded-xl bg-background p-3 ring-1 ring-border">
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium text-foreground">
        {item.artifactId} <span className="font-mono text-xs text-muted-foreground">{item.version}</span>
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="truncate">{item.projectName}</span>
        <span aria-hidden="true">·</span>
        <span className="flex-none">{plural(item.total, "avis", "avis")}</span>
        {item.severities.critical > 0 && <span className="flex-none font-medium text-danger">dont {item.severities.critical} critique{item.severities.critical > 1 ? "s" : ""}</span>}
      </p>
    </div>
    {item.dependencyId ? (
      <Link
        to={appRoutes.smartfixForDependency(item.projectId, item.dependencyId)}
        aria-label={`Corrections SmartFix pour ${item.artifactId} ${item.version}`}
        className="inline-flex flex-none items-center gap-1 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))]"
      >
        <Wand2 className="size-3.5" aria-hidden="true" /> SmartFix
      </Link>
    ) : null}
  </div>
);

export default Dashboard;
