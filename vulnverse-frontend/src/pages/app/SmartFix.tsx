import ProjectSteps from "@/components/app/ProjectSteps";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, CheckCircle2, Copy, FolderGit2, Loader2, Plus, RotateCw, ScanLine, ServerCrash, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { cardClassName } from "@/components/app/DashboardParts";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import DependencyFormFields, { CoordinatesPreview } from "@/components/dependencies/DependencyFormFields";
import { notifySuccess } from "@/components/projects/notify";
import ApplyVersionDialog, { type ApplyTarget } from "@/components/smartfix/ApplyVersionDialog";
import { formatAnalysisTime, isProjectAnalysisCurrent, useStoredProjectAnalysis, useSearchCorrections, useStoredCorrections } from "@/hooks/useAnalyses";
import { useAllDependencies, type RealDependency } from "@/hooks/useDependencies";
import { GraphQLRequestError } from "@/lib/graphql/client";
import { formatCoordinates, trimCoordinates, validateDependencyInput, type DependencyFieldErrors } from "@/lib/mavenCoordinates";
import type { DependencyInput } from "@/types/vulnverse";
import { cn } from "@/lib/utils";

type Mode = "project" | "manual";
/** The coordinates searched and, for a saved dependency, the dependency they came from. */
type Submitted = { input: DependencyInput; source: RealDependency | null };
type Applied = { dependency: RealDependency; previousVersion: string; version: string };

const fieldOrder = ["groupId", "artifactId", "version"] as const;
const emptyInput: DependencyInput = { groupId: "", artifactId: "", version: "" };
const brandButton =
  "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-60";
const mutedButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-muted px-4 text-sm font-medium text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
const selectTrigger = "h-10 w-full rounded-xl border-border bg-background text-sm focus:ring-offset-0";
const sameCoordinates = (a: DependencyInput, b: DependencyInput) => a.groupId === b.groupId && a.artifactId === b.artifactId && a.version === b.version;

/**
 * Real SmartFix (rechercherCorrections), launched only by the user. Suggestions come only from the
 * backend; applying one is possible only for a saved dependency of the user, after confirmation.
 */
const SmartFix = () => {
  const { projectId: scopedId } = useParams();
  const bilan = useStoredProjectAnalysis(scopedId).latest;
  const [searchParams] = useSearchParams();
  const { projects, data: dependencies, isPending, isError, error, refetch, isFetching } = useAllDependencies(scopedId);
  const originIds = { projectId: scopedId ?? searchParams.get("projectId"), dependencyId: searchParams.get("dependencyId") };
  const prefill = { groupId: searchParams.get("groupId") ?? "", artifactId: searchParams.get("artifactId") ?? "", version: searchParams.get("version") ?? "" };

  const [mode, setMode] = useState<Mode>(!scopedId && prefill.groupId ? "manual" : "project");
  const [projectId, setProjectId] = useState(scopedId ?? "");
  const [dependencyId, setDependencyId] = useState("");
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [values, setValues] = useState<DependencyInput>(prefill);
  const [errors, setErrors] = useState<DependencyFieldErrors>({});
  const [lastSubmitted, setSubmitted] = useState<Submitted | null>(null);
  const [applyTarget, setApplyTarget] = useState<ApplyTarget | null>(null);
  const [applied, setApplied] = useState<Applied | null>(null);
  const search = useSearchCorrections();
  const resultHeading = useRef<HTMLHeadingElement>(null);

  // The ids of the URL are not trusted as such: the dependency must be listed under that project for this account.
  const origin = useMemo(
    () => (dependencies && originIds.projectId && originIds.dependencyId ? (dependencies.find((dependency) => dependency.id === originIds.dependencyId && dependency.projetId === originIds.projectId) ?? null) : null),
    [dependencies, originIds.projectId, originIds.dependencyId],
  );
  const originMissing = Boolean(dependencies && originIds.dependencyId && !origin);
  const preselected = useRef(false);
  useEffect(() => {
    if (origin && !preselected.current) {
      preselected.current = true;
      setMode("project");
      setProjectId(origin.projetId);
      setDependencyId(origin.id);
    }
  }, [origin]);

  useEffect(() => {
    if (search.isSuccess || search.isError || applied) resultHeading.current?.focus();
  }, [search.isSuccess, search.isError, applied]);

  const projectDependencies = useMemo(() => (dependencies ?? []).filter((dependency) => dependency.projetId === projectId), [dependencies, projectId]);
  const currentBilan = scopedId && bilan && dependencies && isProjectAnalysisCurrent(bilan, projectDependencies) ? bilan.result : null;
  const affectedIds = new Set(currentBilan?.resultats.filter(item => item.analyse?.analyseEffectuee && item.analyse.nombreVulnerabilites > 0).map(item => item.dependance.id));
  const choices = scopedId ? projectDependencies.filter(dep => affectedIds.has(dep.id)) : projectDependencies;
  const selected = choices.find((dependency) => dependency.id === dependencyId) ?? (scopedId ? choices[0] : null);
  const stored = useStoredCorrections(lastSubmitted?.input ?? (scopedId ? selected : null));
  const submitted = lastSubmitted ?? (scopedId && selected && stored ? { input: selected, source: selected } : null);

  const launch = (input: DependencyInput, source: RealDependency | null) => {
    if (search.isPending) return;
    const trimmed = trimCoordinates(input);
    setApplied(null);
    setSubmitted({ input: trimmed, source });
    search.mutate(trimmed);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (search.isPending) return;
    if (mode === "project") {
      if (!selected) {
        setSelectionError(projectId ? "Choisissez une dépendance du projet." : "Choisissez d’abord un projet, puis une dépendance.");
        document.getElementById(projectId ? "smartfix-dependency" : "smartfix-project")?.focus();
        return;
      }
      launch(selected, selected);
      return;
    }
    const found = validateDependencyInput(values);
    const firstInvalid = fieldOrder.find((field) => found[field]);
    if (firstInvalid) {
      // Invalid coordinates: nothing is sent to the backend.
      setErrors(found);
      document.getElementById(`smartfix-${firstInvalid}`)?.focus();
      return;
    }
    launch(values, null);
  };

  const copy = async (coordinates: string) => {
    try {
      await navigator.clipboard.writeText(coordinates);
      notifySuccess("Coordonnées copiées", coordinates);
    } catch {
      toast.error("Copie impossible", { description: coordinates, className: "vulnverse-theme !rounded-2xl !border-border !bg-card !text-foreground" });
    }
  };

  // Applying is offered only while the saved dependency still has exactly the coordinates that were searched.
  const source = submitted?.source ? (dependencies?.find((dependency) => dependency.id === submitted.source?.id) ?? null) : null;
  const canApply = Boolean(source && submitted && sameCoordinates(source, submitted.input));
  const result = stored?.result;
  const networkError = search.error instanceof GraphQLRequestError && search.error.kind === "network";
  const back = scopedId ? { to: appRoutes.projectAnalysis(scopedId), label: "Retour à l’analyse" } : origin ? { to: appRoutes.projectDependency(origin.projetId, origin.id), label: "Retour à la dépendance" } : null;

  const deltaOf = (diminution: number | null) =>
    diminution === null
      ? { label: "Inconnue", className: "!text-muted-foreground" }
      : diminution > 0
        ? { label: `−${diminution} avis`, className: "!text-success" }
        : diminution === 0
          ? { label: "Aucune", className: "!text-muted-foreground" }
          : { label: `+${-diminution} avis`, className: "!text-danger" };
  const maxCount = result ? Math.max(result.nombreVulnerabilitesActuelles, ...result.suggestions.map((item) => item.nombreVulnerabilites ?? 0), 1) : 1;
  // Advisories already known for the selected dependency: only from the project's current saved analysis.
  const knownAdvisories = selected && currentBilan ? (currentBilan.resultats.find((item) => item.dependance.id === selected.id)?.analyse?.nombreVulnerabilites ?? null) : null;
  const obsoleteBilan = Boolean(scopedId && bilan && dependencies && !currentBilan);
  const searchLabel = search.isPending ? "Recherche…" : "Rechercher des corrections";
  const pill = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active ? "bg-brand text-brand-foreground" : "bg-muted text-foreground hover:bg-[hsl(var(--vv-control-active))]",
    );

  return (
    <div className="space-y-5">
      {(back || scopedId) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {back ? (
            <Link to={back.to} className="inline-flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ArrowLeft className="size-4" aria-hidden="true" /> {back.label}
            </Link>
          ) : <span />}
          {scopedId && <ProjectSteps current={4} hasProject={projects.length > 0} hasDependencies={Boolean(projectDependencies.length)} hasAnalysis={Boolean(currentBilan)} />}
        </div>
      )}
      <motion.header {...reveal(0)}>
        <h1 className="text-balance text-2xl font-semibold text-foreground">SmartFix</h1>
        <p className="mt-2 text-sm text-muted-foreground">Comparez les versions candidates d’une dépendance avant de la mettre à jour.</p>
      </motion.header>

      {originMissing && (
        <p role="status" className="rounded-xl bg-card px-4 py-3 text-sm text-muted-foreground ring-1 ring-border">
          La dépendance d’origine est introuvable parmi vos projets : elle a peut-être été supprimée.
        </p>
      )}

      {/* Selection: project, dependency, current version, and the single main action. */}
      <motion.section {...reveal(1)} aria-label="Dépendance à examiner" className={cardClassName}>
        <form noValidate onSubmit={handleSubmit} aria-busy={search.isPending}>
          <Tabs value={mode} onValueChange={(value) => setMode(value as Mode)}>
            {!scopedId && (
              <TabsList className="mb-4 h-auto gap-2 bg-transparent p-0">
                <TabsTrigger value="project" className={cn(pill(false), "data-[state=active]:bg-brand data-[state=active]:text-brand-foreground data-[state=active]:shadow-none focus-visible:ring-offset-0")}>
                  <FolderGit2 className="size-4" aria-hidden="true" /> Depuis un projet
                </TabsTrigger>
                <TabsTrigger value="manual" className={cn(pill(false), "data-[state=active]:bg-brand data-[state=active]:text-brand-foreground data-[state=active]:shadow-none focus-visible:ring-offset-0")}>
                  Saisie libre
                </TabsTrigger>
              </TabsList>
            )}

            <TabsContent value="project" className="mt-0 focus-visible:ring-offset-0">
              {isPending ? (
                <LoadingRows label="Chargement de vos dépendances…" rows={1} />
              ) : isError ? (
                <LoadError error={error} onRetry={refetch} retrying={isFetching} />
              ) : projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {scopedId ? "Projet introuvable." : "Aucun projet pour le moment."} <Link to={appRoutes.newProject} className="text-foreground underline underline-offset-4 hover:text-brand">Créer un projet</Link>
                </p>
              ) : (
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_auto] lg:items-end">
                  {scopedId ? (
                    <div className="space-y-1.5">
                      <p className="text-sm text-muted-foreground">Projet</p>
                      <p className="flex h-10 items-center gap-2 truncate rounded-xl bg-background px-3 text-sm font-medium text-foreground ring-1 ring-border">
                        <FolderGit2 className="size-4 flex-none text-brand" aria-hidden="true" /> <span className="truncate">{projects[0]?.nom}</span>
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="smartfix-project" className="text-sm font-normal text-muted-foreground">Projet</Label>
                      <Select
                        value={projectId}
                        disabled={search.isPending}
                        onValueChange={(value) => {
                          // Radix may report the current value again when it is set from code: keep the dependency then.
                          if (value === projectId) return;
                          setProjectId(value);
                          setDependencyId("");
                          setSelectionError(null);
                        }}
                      >
                        <SelectTrigger id="smartfix-project" className={selectTrigger}>
                          <SelectValue placeholder="Choisir un projet" />
                        </SelectTrigger>
                        <SelectContent className="vulnverse-theme rounded-xl border-border bg-popover text-popover-foreground">
                          {projects.map((project) => (
                            <SelectItem key={project.id} value={project.id} className="rounded-lg text-sm focus:bg-muted focus:text-foreground">{project.nom}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="smartfix-dependency" className="text-sm font-normal text-muted-foreground">Dépendance</Label>
                    {scopedId && !choices.length ? (
                      <p role="status" className="flex min-h-10 items-center text-sm text-muted-foreground">
                        {currentBilan ? (
                          currentBilan.nombreEchecs ? "Aucun avis sur les dépendances analysées. Certaines analyses ont échoué." : "Aucune dépendance avec un avis de vulnérabilité dans l’analyse actuelle."
                        ) : obsoleteBilan ? (
                          <span>L’analyse enregistrée est obsolète.&nbsp;<Link to={appRoutes.projectAnalysis(scopedId)} className="text-foreground underline underline-offset-4 hover:text-brand">Relancer l’analyse</Link></span>
                        ) : (
                          <span>Aucune analyse enregistrée.&nbsp;<Link to={appRoutes.projectAnalysis(scopedId)} className="text-foreground underline underline-offset-4 hover:text-brand">Analyser le projet</Link></span>
                        )}
                      </p>
                    ) : projectId && projectDependencies.length === 0 ? (
                      <p className="flex min-h-10 items-center text-sm text-muted-foreground">
                        Ce projet n’a aucune dépendance.&nbsp;
                        <Link to={appRoutes.projectNewDependency(projectId)} className="inline-flex items-center gap-1 text-foreground underline underline-offset-4 hover:text-brand"><Plus className="size-3.5" aria-hidden="true" />Ajouter</Link>
                      </p>
                    ) : (
                      <Select
                        value={selected?.id ?? ""}
                        disabled={!projectId || search.isPending}
                        onValueChange={(value) => {
                          // Ignore the empty value Radix can emit while its options mount.
                          if (!value) return;
                          setSubmitted(null);
                          setApplied(null);
                          search.reset();
                          setDependencyId(value);
                          setSelectionError(null);
                        }}
                      >
                        <SelectTrigger id="smartfix-dependency" className={selectTrigger}>
                          <SelectValue placeholder={projectId ? "Choisir une dépendance" : "Choisissez d’abord un projet"} />
                        </SelectTrigger>
                        <SelectContent className="vulnverse-theme rounded-xl border-border bg-popover text-popover-foreground">
                          {choices.map((dependency) => (
                            <SelectItem key={dependency.id} value={dependency.id} className="rounded-lg text-sm focus:bg-muted focus:text-foreground">
                              {dependency.artifactId} <span className="font-mono text-muted-foreground">{dependency.version}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm text-muted-foreground">Version actuelle</p>
                    <p className="flex h-10 items-center gap-2 rounded-xl bg-background px-3 ring-1 ring-border">
                      <span className="font-mono text-sm text-foreground">{selected?.version ?? "—"}</span>
                      {knownAdvisories !== null && (
                        <span className={cn("dash-tag ml-auto", knownAdvisories > 0 ? "!text-danger" : "")} title="D’après l’analyse actuelle du projet">
                          {knownAdvisories} avis
                        </span>
                      )}
                    </p>
                  </div>
                  <button type="submit" className={brandButton} disabled={search.isPending || Boolean(scopedId && !selected)}>
                    {search.isPending ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : <Wand2 className="size-4" aria-hidden="true" />} {searchLabel}
                  </button>
                </div>
              )}
              {selectionError && <p id="smartfix-selection-error" role="alert" className="mt-2 text-xs text-danger">{selectionError}</p>}
              {selected && (
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="break-all font-mono">{formatCoordinates(selected)}</span>
                  <Link to={appRoutes.projectDependency(selected.projetId, selected.id)} className="text-foreground underline-offset-4 hover:text-brand hover:underline">Voir la fiche</Link>
                </p>
              )}
            </TabsContent>

            <TabsContent value="manual" className="mt-0 focus-visible:ring-offset-0">
              <fieldset disabled={search.isPending} className="[&>div]:grid [&>div]:gap-4 [&>div]:space-y-0 md:[&>div]:grid-cols-3">
                <DependencyFormFields
                  idPrefix="smartfix"
                  values={values}
                  errors={errors}
                  onChange={(field, value) => {
                    setValues((current) => ({ ...current, [field]: value }));
                    setErrors((current) => ({ ...current, [field]: undefined }));
                  }}
                />
              </fieldset>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                <CoordinatesPreview values={values} />
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={search.isPending}
                    className={mutedButton}
                    onClick={() => {
                      setValues(emptyInput);
                      setErrors({});
                      setSubmitted(null);
                      search.reset();
                    }}
                  >
                    Effacer
                  </button>
                  <button type="submit" className={brandButton} disabled={search.isPending}>
                    <Wand2 className="size-4" aria-hidden="true" /> {searchLabel}
                  </button>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </form>
      </motion.section>

      <section aria-label="Résultat SmartFix" className="space-y-5">
        {search.isPending ? (
          <div role="status" aria-live="polite" className={cn(cardClassName, "flex flex-col items-center py-10 text-center")}>
            <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand text-white"><Wand2 className="size-5" /></span>
            <p className="font-medium text-foreground">Recherche de corrections en cours…</p>
            {submitted && <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{formatCoordinates(submitted.input)}</p>}
            <div aria-hidden="true" className="relative mt-5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted">
              <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-brand motion-safe:animate-[analysis-indeterminate_1.4s_ease-in-out_infinite]" />
            </div>
          </div>
        ) : applied ? (
          <div className={cardClassName}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-xl bg-success/15 text-success"><CheckCircle2 className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 ref={resultHeading} tabIndex={-1} className="break-all text-sm font-semibold text-foreground focus:outline-none">Version enregistrée pour {applied.dependency.artifactId}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  <span className="font-mono">{applied.previousVersion}</span> → <span className="font-mono text-foreground">{applied.version}</span> dans {applied.dependency.projetNom}. L’analyse précédente reste dans l’historique mais ne correspond plus à la configuration actuelle.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={appRoutes.projectDependency(applied.dependency.projetId, applied.dependency.id)} className={mutedButton}>Voir la dépendance</Link>
                {scopedId ? (
                  <Link to={appRoutes.projectAnalysis(scopedId)} className={brandButton}><ScanLine className="size-4" aria-hidden="true" /> Réanalyser le projet</Link>
                ) : (
                  <Link to={appRoutes.analysesDependencyFor({ ...applied.dependency, version: applied.version }, { projectId: applied.dependency.projetId, dependencyId: applied.dependency.id })} className={brandButton}>
                    <ScanLine className="size-4" aria-hidden="true" /> Analyser la nouvelle version
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : search.isError ? (
          <div className={cn(cardClassName, "ring-warning/40")}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-xl bg-warning/15 text-warning">
                {networkError ? <ServerCrash className="size-5" /> : <AlertTriangle className="size-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 ref={resultHeading} tabIndex={-1} className="text-sm font-semibold text-foreground focus:outline-none">{networkError ? "Serveur VulnVerse injoignable" : "Recherche de corrections impossible"}</h2>
                <p className="mt-1 text-sm text-warning">{search.error instanceof Error ? search.error.message : "Une erreur inattendue est survenue."}</p>
                {submitted && <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{formatCoordinates(submitted.input)}</p>}
              </div>
              {submitted && (
                <button type="button" className={mutedButton} onClick={() => launch(submitted.input, submitted.source)}><RotateCw className="size-4" aria-hidden="true" /> Réessayer</button>
              )}
            </div>
          </div>
        ) : !result || !stored || !submitted ? null : (
          <>
            {/* Current version: the template's figure tiles. */}
            <motion.div {...reveal(2)} className={cardClassName}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 ref={resultHeading} tabIndex={-1} className="text-sm font-semibold text-foreground focus:outline-none">Version actuelle</h2>
                <span className="text-xs text-muted-foreground">Recherche de {formatAnalysisTime(stored.analysedAt)} · Maven Central et OSV.dev</span>
              </div>
              <dl className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                <div className="col-span-2 min-w-0 rounded-xl bg-background px-4 py-3 ring-1 ring-border lg:col-span-1">
                  <dt className="text-xs text-muted-foreground">Dépendance</dt>
                  <dd className="mt-1 truncate text-sm font-semibold text-foreground">{result.dependanceActuelle.artifactId}</dd>
                  <dd className="truncate font-mono text-[11px] text-muted-foreground" title={result.dependanceActuelle.groupId}>{result.dependanceActuelle.groupId}</dd>
                </div>
                <div className="rounded-xl bg-background px-4 py-3 ring-1 ring-border">
                  <dt className="text-xs text-muted-foreground">Version actuelle</dt>
                  <dd className="mt-1 font-mono text-xl font-semibold text-foreground">{result.dependanceActuelle.version}</dd>
                </div>
                <div className="rounded-xl bg-background px-4 py-3 ring-1 ring-border">
                  <dt className="text-xs text-muted-foreground">Avis recensés</dt>
                  <dd className={cn("mt-1 text-xl font-semibold tabular-nums", result.nombreVulnerabilitesActuelles ? "text-danger" : "text-foreground")}>{result.nombreVulnerabilitesActuelles}</dd>
                </div>
                <div className="col-span-2 rounded-xl bg-background px-4 py-3 ring-1 ring-border lg:col-span-1">
                  <dt className="text-xs text-muted-foreground">Recherche</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {result.suggestions.length ? `${result.suggestions.length} version${result.suggestions.length > 1 ? "s" : ""} candidate${result.suggestions.length > 1 ? "s" : ""}` : "Aucune version candidate"}
                  </dd>
                  {result.message && <dd className="truncate text-[11px] text-muted-foreground" title={result.message}>{result.message}</dd>}
                </div>
              </dl>
            </motion.div>

            {/* Candidate versions: one compact table (template table look). */}
            <motion.div {...reveal(3)} className={cn(cardClassName, "p-4 sm:p-5")}>
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-sm font-semibold text-foreground">Versions candidates</h2>
                <p className="flex items-center gap-1.5 text-xs text-warning">
                  <AlertTriangle className="size-3.5 flex-none" aria-hidden="true" />
                  Moins d’avis ne garantit ni la sécurité ni la compatibilité.
                </p>
              </div>
              {submitted.source && !canApply && (
                <p role="status" className="mb-3 rounded-xl bg-background px-3 py-2 text-sm text-muted-foreground ring-1 ring-border">
                  Les coordonnées de la dépendance ont changé depuis cette recherche : relancez-la avant d’utiliser une version.
                </p>
              )}

              {result.suggestions.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <span aria-hidden="true" className="mb-3 grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground"><Wand2 className="size-5" /></span>
                  <p className="text-sm text-foreground">Aucune version candidate</p>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">{result.message}</p>
                </div>
              ) : (
                <>
                  <div className="hidden md:block">
                    <table className="dash-table">
                      <thead>
                        <tr>
                          <th scope="col">Version candidate</th>
                          <th scope="col">Avis recensés</th>
                          <th scope="col">Réduction</th>
                          <th scope="col" className="!text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.suggestions.map((suggestion) => (
                          <tr key={suggestion.versionCandidate}>
                            <td>
                              <span className="block font-mono text-[13px] font-semibold text-foreground">{suggestion.versionCandidate}</span>
                              {suggestion.message && <span className="block max-w-[320px] truncate text-[11.5px] text-muted-foreground" title={suggestion.message}>{suggestion.message}</span>}
                            </td>
                            <td><AdvisoryBar count={suggestion.nombreVulnerabilites} max={maxCount} /></td>
                            <td><span className={cn("dash-tag", deltaOf(suggestion.diminutionAvis).className)}>{deltaOf(suggestion.diminutionAvis).label}</span></td>
                            <td><span className="flex items-center justify-end gap-2">{candidateActions(suggestion.versionCandidate, suggestion.nombreVulnerabilites)}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="space-y-2 md:hidden">
                    {result.suggestions.map((suggestion) => (
                      <li key={suggestion.versionCandidate} className="rounded-xl bg-background p-3 ring-1 ring-border">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-semibold text-foreground">{suggestion.versionCandidate}</span>
                          <span className={cn("dash-tag", deltaOf(suggestion.diminutionAvis).className)}>{deltaOf(suggestion.diminutionAvis).label}</span>
                        </div>
                        <div className="mt-2"><AdvisoryBar count={suggestion.nombreVulnerabilites} max={maxCount} /></div>
                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">{candidateActions(suggestion.versionCandidate, suggestion.nombreVulnerabilites)}</div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {!submitted.source && result.suggestions.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">Recherche libre : rien n’est modifié. Pour appliquer une version, lancez la recherche depuis un projet.</p>
              )}
            </motion.div>
          </>
        )}
      </section>

      <ApplyVersionDialog
        target={applyTarget}
        onOpenChange={(open) => !open && setApplyTarget(null)}
        onApplied={(dependency, version) => {
          setApplyTarget(null);
          setSubmitted(null);
          search.reset();
          setApplied({ dependency, previousVersion: dependency.version, version });
        }}
      />
    </div>
  );

  /** Actions of one candidate: analyse it, then use it (saved dependency) or copy it (free search). */
  function candidateActions(version: string, count: number | null) {
    if (!result) return null;
    const candidate = { ...result.dependanceActuelle, version };
    return (
      <>
        <Link to={appRoutes.analysesDependencyFor(candidate)} aria-label={`Voir l’analyse de la version ${version}`} title="Analyser cette version" className="grid size-8 place-items-center rounded-lg bg-muted text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ScanLine className="size-4" aria-hidden="true" />
        </Link>
        {canApply && source && count !== null ? (
          <button type="button" onClick={() => setApplyTarget({ dependency: source, version })} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand/15 px-3 text-xs font-medium text-brand transition-colors hover:bg-brand hover:text-brand-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Utiliser cette version
          </button>
        ) : !submitted?.source ? (
          <button type="button" onClick={() => void copy(formatCoordinates(candidate))} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-3 text-xs font-medium text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Copy className="size-3.5" aria-hidden="true" /> Copier
          </button>
        ) : null}
      </>
    );
  }
};

/** Advisory count of a candidate with a bar relative to the largest count; a failed analysis is never "0". */
const AdvisoryBar = ({ count, max }: { count: number | null; max: number }) =>
  count === null ? (
    <span className="text-xs text-warning">Analyse impossible</span>
  ) : (
    <span className="flex items-center gap-2.5">
      <span className="w-6 text-right font-mono text-[13px] tabular-nums">{count}</span>
      <span aria-hidden="true" className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
        <span className={cn("block h-full rounded-full", count ? "bg-danger" : "bg-muted-foreground/40")} style={{ width: `${(count / max) * 100}%` }} />
      </span>
    </span>
  );

export default SmartFix;
