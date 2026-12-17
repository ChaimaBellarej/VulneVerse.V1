import ProjectSteps from "@/components/app/ProjectSteps";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CircleDashed, FileCode2, Info, Loader2, RotateCw, ServerCrash, Settings2, Upload } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { reveal } from "@/components/app/motion";
import { appRoutes } from "@/components/app/navigation";
import PomDropzone from "@/components/pom/PomDropzone";
import { useImportPom, type ImportItem, type ImportItemState } from "@/hooks/useImportPom";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { useProjectDependencies } from "@/hooks/useDependencies";
import { isProjectAnalysisCurrent, useStoredProjectAnalysis } from "@/hooks/useAnalyses";
import { useProjectDetail } from "@/hooks/useProjects";
import { GraphQLRequestError } from "@/lib/graphql/client";
import { parsePom, readPomFile, type ParsedPom, type PomEntry } from "@/lib/pom/parsePom";
import { cn } from "@/lib/utils";

const statusBadge: Record<PomEntry["status"], { label: string; className: string }> = {
  ready: { label: "Prête", className: "!text-success" },
  unresolved: { label: "Version non résolue", className: "!text-warning" },
  invalid: { label: "Coordonnées invalides", className: "!text-danger" },
  duplicate: { label: "Doublon", className: "!text-muted-foreground" },
};

const sourceLabel: Record<NonNullable<PomEntry["versionSource"]>, string> = {
  declared: "déclarée",
  property: "propriété du POM",
  dependencyManagement: "gestion locale",
  parent: "parent Maven",
  bom: "BOM importé",
};

const ImportPom = () => {
  const { projectId } = useParams();
  const projectQuery = useProjectDetail(projectId);
  const project = projectQuery.data;
  const dependencies = useProjectDependencies(projectId, project?.nom);
  const bilan = useStoredProjectAnalysis(projectId).latest;
  const importer = useImportPom();


  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedPom | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const resultHeading = useRef<HTMLHeadingElement>(null);

  const resolution = useMutation({ mutationFn: parsePom });
  const load = async (name: string, content: string) => {
    importer.reset();
    setFileName(name);
    try {
      const result = await resolution.mutateAsync(content);
      setParsed(result);
      setFileError(null);
      // Only importable entries are preselected; nothing invalid is ever selected silently. For a library
      // declared with several versions, only the last declaration (the one Maven keeps) is preselected.
      const lastOfLibrary = new Map(result.entries.map((entry) => [`${entry.groupId}:${entry.artifactId}`, entry.index]));
      setSelected(
        new Set(
          result.entries
            .filter((entry) => entry.status === "ready" && (!entry.conflict || lastOfLibrary.get(`${entry.groupId}:${entry.artifactId}`) === entry.index))
            .map((entry) => entry.index),
        ),
      );
    } catch (error) {
      setParsed(null);
      setFileError(error instanceof Error ? error.message : "Ce fichier n’a pas pu être lu.");
    }
  };

  const onFile = async (file: File) => {
    setReading(true);
    try {
      await load(file.name, await readPomFile(file));
    } catch (error) {
      setParsed(null);
      setFileName(file.name);
      setFileError(error instanceof Error ? error.message : "Ce fichier n’a pas pu être lu.");
    } finally {
      setReading(false);
    }
  };

  useEffect(() => {
    if (importer.isSuccess || importer.isError) resultHeading.current?.focus();
  }, [importer.isSuccess, importer.isError]);

  // After an incomplete import, bring the first failed dependency into view in the list.
  const firstFailed = Object.entries(importer.states).find(([, state]) => state.status === "failed")?.[0];
  useEffect(() => {
    if (importer.isPending || firstFailed === undefined) return;
    document.querySelectorAll(`[data-pom-entry="${firstFailed}"]`).forEach((row) => {
      if ((row as HTMLElement).offsetParent) row.scrollIntoView({ block: "nearest" });
    });
  }, [importer.isPending, firstFailed]);

  const entries = useMemo(() => parsed?.entries ?? [], [parsed]);
  const counts = {
    ready: entries.filter((entry) => entry.status === "ready").length,
    unresolved: entries.filter((entry) => entry.status === "unresolved" || entry.status === "invalid").length,
    duplicate: entries.filter((entry) => entry.status === "duplicate").length,
  };
  const chosen: ImportItem[] = entries
    .filter((entry) => entry.status === "ready" && selected.has(entry.index) && entry.groupId && entry.artifactId && entry.version)
    .map((entry) => ({ key: entry.index, input: { groupId: entry.groupId!, artifactId: entry.artifactId!, version: entry.version! } }));
  const values = Object.values(importer.states);
  const done = values.filter((state) => state.status === "saved" || state.status === "skipped" || state.status === "failed").length;
  const saved = values.filter((state) => state.status === "saved").length;
  const skipped = values.filter((state) => state.status === "skipped").length;
  const failedKeys = Object.entries(importer.states).filter(([, state]) => state.status === "failed").map(([key]) => Number(key));
  const total = values.length;

  const startImport = (items: ImportItem[]) => {
    if (importer.isPending || !items.length || !project) return;
    importer.mutate({ project: { id: project.id, nom: project.nom }, items });
  };

  const toggleAll = (value: boolean) =>
    setSelected(value ? new Set(entries.filter((entry) => entry.status === "ready").map((entry) => entry.index)) : new Set());

  if (projectQuery.isPending) return <LoadingRows label="Chargement du projet…" />;
  if (projectQuery.isError) return <LoadError error={projectQuery.error} onRetry={() => void projectQuery.refetch()} retrying={projectQuery.isFetching} />;
  if (!project) return <p>Projet introuvable. <Link to={appRoutes.projects}>Retour à mes projets</Link></p>;

  const hasDependencies = Boolean(dependencies.data?.length);
  const finished = Boolean(importer.project) && !importer.isPending;
  const resetFile = () => {
    setParsed(null);
    setFileName(null);
    setFileError(null);
    importer.reset();
  };
  const continueButton = (
    <Link
      to={appRoutes.projectAnalysis(project.id)}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
    >
      Continuer vers l’analyse <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
  const ghostButton = "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-muted px-4 text-sm font-medium text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
  const incomplete = importer.isError || failedKeys.length > 0;
  const importable = counts.ready;
  const checkbox = (entry: PomEntry, extraClassName?: string) => {
    const id = `pom-entry-${entry.index}`;
    return (
      <Checkbox
        id={id}
        className={cn("border-muted-foreground data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-white", extraClassName)}
        checked={entry.status === "ready" && selected.has(entry.index)}
        disabled={entry.status !== "ready" || Boolean(importer.project) || importer.isPending}
        aria-label={`Importer ${entry.artifactId ?? "cette dépendance"}`}
        onCheckedChange={(value) =>
          setSelected((current) => {
            const next = new Set(current);
            if (value) next.add(entry.index);
            else next.delete(entry.index);
            return next;
          })
        }
      />
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={appRoutes.project(project.id)} className="inline-flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft className="size-4 flex-none" aria-hidden="true" /> <span className="truncate">{project.nom}</span>
        </Link>
        <ProjectSteps current={2} hasProject hasDependencies={hasDependencies} hasAnalysis={Boolean(bilan && isProjectAnalysisCurrent(bilan, dependencies.data))} />
      </div>
      <motion.header {...reveal(0)} className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-balance text-2xl font-semibold text-foreground">Importer un pom.xml</h1>
          <p className="mt-2 truncate text-sm text-muted-foreground">Dans <span className="font-medium text-foreground">{project.nom}</span>{hasDependencies ? ` · ${dependencies.data?.length} dépendance${(dependencies.data?.length ?? 0) > 1 ? "s" : ""} déjà enregistrée${(dependencies.data?.length ?? 0) > 1 ? "s" : ""}` : ""}</p>
        </div>
        {!parsed && hasDependencies && continueButton}
      </motion.header>

      {!parsed ? (
        <motion.div {...reveal(1)}>
          <PomDropzone
            onFile={(file) => void onFile(file)}
            error={fileError}
            busy={reading}
            footer={
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <Settings2 className="size-3.5" aria-hidden="true" /> Pas de pom.xml ?
                <Link to={appRoutes.projectNewDependency(project.id)} className="text-foreground underline-offset-4 hover:text-brand hover:underline">Ajouter une dépendance manuellement</Link>
              </p>
            }
          />
        </motion.div>
      ) : (
        <motion.section {...reveal(1)} aria-labelledby="pom-summary" className="rounded-2xl bg-card shadow-sm ring-1 ring-border">
          {/* File and counts */}
          <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-xl bg-brand text-white"><FileCode2 className="size-5" /></span>
              <div className="min-w-0">
                <h2 id="pom-summary" className="truncate text-sm font-semibold text-foreground" title={fileName ?? undefined}>{fileName}</h2>
                <p className="truncate text-xs text-muted-foreground">
                  {entries.length} dépendance{entries.length > 1 ? "s" : ""} détectée{entries.length > 1 ? "s" : ""}
                  {parsed.artifactId ? <> · <span className="font-mono">{[parsed.groupId, parsed.artifactId, parsed.version].filter(Boolean).join(":")}</span></> : null}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="dash-tag !text-success" title="Coordonnées complètes, version résolue">{importable} importable{importable > 1 ? "s" : ""}</span>
              {counts.unresolved > 0 && <span className="dash-tag !text-warning" title="Version non résolue ou coordonnées invalides : jamais importées">{counts.unresolved} non résolue{counts.unresolved > 1 ? "s" : ""}</span>}
              {counts.duplicate > 0 && <span className="dash-tag" title="Déjà déclarée plus haut dans ce POM">{counts.duplicate} doublon{counts.duplicate > 1 ? "s" : ""}</span>}
              {!importer.project && !importer.isPending && (
                <button type="button" onClick={resetFile} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Upload className="size-3.5" aria-hidden="true" /> Changer de fichier
                </button>
              )}
            </div>
          </div>
          {parsed.notes.length > 0 && (
            <ul className="space-y-1 border-b border-border bg-background/40 px-4 py-2.5 sm:px-5">
              {parsed.notes.map((note) => (
                <li key={note} className="flex gap-2 text-xs leading-relaxed text-muted-foreground"><Info className="mt-0.5 size-3.5 flex-none text-brand" aria-hidden="true" />{note}</li>
              ))}
            </ul>
          )}

          {entries.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <CircleDashed className="mb-3 size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-foreground">Aucune dépendance dans ce POM</p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">La section project/dependencies est absente ou vide. Les entrées de dependencyManagement ne sont pas importées.</p>
            </div>
          ) : (
            /* Long POMs scroll inside the list, so the import bar below always stays on screen. */
            <div className="max-h-[max(200px,calc(100dvh-520px))] overflow-y-auto">
              {/* Desktop: compact table with a sticky header. */}
              <table className="dash-table hidden md:table">
                <thead className="sticky top-0 z-[1]">
                  <tr>
                    <th scope="col" className="w-12 !rounded-none !pl-5">
                      {!importer.project && importable > 0 ? (
                        <Checkbox
                          aria-label={selected.size === importable ? "Tout désélectionner" : "Tout sélectionner"}
                          checked={selected.size === 0 ? false : selected.size === importable ? true : "indeterminate"}
                          disabled={importer.isPending}
                          onCheckedChange={(value) => toggleAll(value === true)}
                          className="border-muted-foreground data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-white data-[state=indeterminate]:border-brand data-[state=indeterminate]:bg-brand data-[state=indeterminate]:text-white"
                        />
                      ) : <span className="sr-only">Sélection</span>}
                    </th>
                    <th scope="col">Dépendance</th>
                    <th scope="col">Version</th>
                    <th scope="col" className="!rounded-none">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.index} data-pom-entry={entry.index}>
                      <td className="!pl-5 align-top !pt-4">{checkbox(entry)}</td>
                      <td className="max-w-[360px] py-2.5">
                        <label htmlFor={`pom-entry-${entry.index}`} className="block min-w-0 cursor-pointer">
                          <span className="block truncate text-sm font-medium text-foreground">{entry.artifactId ?? "artifactId inconnu"}</span>
                          <span className="block truncate font-mono text-[11px] text-muted-foreground" title={entry.groupId ?? undefined}>{entry.groupId ?? "groupId inconnu"}</span>
                        </label>
                      </td>
                      <td className="whitespace-nowrap py-2.5">
                        <span className="block font-mono text-[12.5px] text-foreground">{entry.version ?? entry.rawVersion ?? "version ?"}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {entry.versionSource ? sourceLabel[entry.versionSource] : "—"}
                          {entry.versionSource && entry.versionSource !== "declared" && entry.origine && entry.origine !== "pom.xml" ? ` (${entry.origine})` : ""}
                          {entry.scope ? ` · ${entry.scope}` : ""}{entry.optional ? " · optional" : ""}
                        </span>
                      </td>
                      <td className="py-2.5"><EntryStatus entry={entry} state={importer.states[entry.index]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Phones: one compact row per dependency. */}
              <ul aria-label="Dépendances du POM" className="divide-y divide-border md:hidden">
                {entries.map((entry) => (
                  <li key={entry.index} data-pom-entry={entry.index} className="flex items-start gap-3 px-4 py-3">
                    {checkbox(entry, "mt-0.5")}
                    <label htmlFor={`pom-entry-${entry.index}`} className="min-w-0 flex-1 cursor-pointer">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="break-all text-sm font-medium text-foreground">{entry.artifactId ?? "artifactId inconnu"}</span>
                        <span className="font-mono text-xs text-muted-foreground">{entry.version ?? entry.rawVersion ?? "version ?"}</span>
                      </span>
                      <span className="block break-all font-mono text-[11px] text-muted-foreground">{entry.groupId ?? "groupId inconnu"}{entry.scope ? ` · ${entry.scope}` : ""}</span>
                      <span className="mt-1.5 block"><EntryStatus entry={entry} state={importer.states[entry.index]} /></span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action bar: the import button, then the result of the import, in one place. */}
          <div className="sticky bottom-0 z-10 rounded-b-2xl border-t border-border bg-card px-4 py-3.5 sm:px-5">
            {!importer.project && !importer.isPending ? (
              entries.length > 0 && (
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{chosen.length} sélectionnée{chosen.length > 1 ? "s" : ""} sur {importable} importable{importable > 1 ? "s" : ""}</span>
                    {importable > 1 && (
                      <span className="flex items-center gap-2 md:hidden">
                        <button type="button" className="text-foreground underline-offset-4 hover:text-brand hover:underline" onClick={() => toggleAll(true)}>Tout sélectionner</button>
                        <span aria-hidden="true">·</span>
                        <button type="button" className="text-foreground underline-offset-4 hover:text-brand hover:underline" onClick={() => toggleAll(false)}>Aucune</button>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={chosen.length === 0}
                    onClick={() => startImport(chosen)}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Check className="size-4" aria-hidden="true" /> Importer {chosen.length} dépendance{chosen.length > 1 ? "s" : ""}
                  </button>
                </div>
              )
            ) : (
              <div aria-live="polite">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-10 flex-none place-items-center rounded-xl",
                        importer.isPending ? "bg-muted text-foreground" : incomplete ? "bg-warning/15 text-warning" : "bg-success/15 text-success",
                      )}
                    >
                      {importer.isPending ? <Loader2 className="size-5 motion-safe:animate-spin" /> : incomplete ? <AlertTriangle className="size-5" /> : <Check className="size-5" />}
                    </span>
                    <div className="min-w-0">
                      <h2 ref={resultHeading} tabIndex={-1} className="text-sm font-semibold text-foreground focus:outline-none">
                        {importer.isPending ? "Importation en cours…" : incomplete ? "Importation incomplète" : "Importation réussie"}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {saved} enregistrée{saved > 1 ? "s" : ""}{skipped ? ` · ${skipped} déjà présente${skipped > 1 ? "s" : ""}` : ""}{failedKeys.length ? ` · ${failedKeys.length} en échec` : ""} · {done}/{total}
                      </p>
                    </div>
                  </div>
                  {finished && (
                    <div className="flex flex-wrap items-center gap-2">
                      {incomplete && (
                        <button type="button" className={ghostButton} onClick={() => startImport(chosen.filter((item) => !["saved", "skipped"].includes(importer.states[item.key]?.status)))}>
                          <RotateCw className="size-4" aria-hidden="true" /> {failedKeys.length > 1 ? `Réessayer les ${failedKeys.length} échecs` : "Réessayer"}
                        </button>
                      )}
                      <button type="button" className={ghostButton} onClick={resetFile}>
                        <Upload className="size-4" aria-hidden="true" /> Autre pom.xml
                      </button>
                      {(saved + skipped > 0 || hasDependencies) && continueButton}
                    </div>
                  )}
                </div>
                {importer.isPending && (
                  <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Progression de l’importation">
                    <span className="absolute inset-y-0 left-0 rounded-full bg-brand transition-[width] duration-300" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                  </div>
                )}
                {importer.isError && (
                  <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-warning/10 px-3 py-2 text-[13px] text-warning ring-1 ring-warning/30">
                    {importer.error instanceof GraphQLRequestError && importer.error.kind === "network" ? <ServerCrash className="mt-0.5 size-4 flex-none" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 size-4 flex-none" aria-hidden="true" />}
                    {importer.error instanceof Error ? importer.error.message : "L’importation a été interrompue."}
                  </p>
                )}
              </div>
            )}
          </div>
        </motion.section>
      )}
    </div>
  );
};

/** Status of one POM entry: its preview state, then its import state once the import has started. */
const EntryStatus = ({ entry, state }: { entry: PomEntry; state: ImportItemState | undefined }) => (
  <span className="flex flex-col gap-1">
    <span className="flex flex-wrap items-center gap-1.5">
      {entry.status === "ready" ? <span className="dash-tag !text-success">Prête</span> : <span className={cn("dash-tag", statusBadge[entry.status].className)}>{statusBadge[entry.status].label}</span>}
      {entry.conflict && <span className="dash-tag !text-warning" title="Déclarée plusieurs fois avec des versions différentes">Versions multiples</span>}
    </span>
    {entry.reason && <span className="text-[11.5px] leading-snug text-warning">{entry.reason}</span>}
    {entry.conflict && !entry.reason && <span className="text-[11.5px] leading-snug text-muted-foreground">Vérifiez la version à importer.</span>}
    {state && state.status !== "pending" && (
      <span className={cn("flex items-center gap-1.5 text-[11.5px]", state.status === "failed" ? "text-danger" : state.status === "saved" ? "text-success" : "text-muted-foreground")}>
        {state.status === "saving" && <Loader2 className="size-3 motion-safe:animate-spin" aria-hidden="true" />}
        {{ saving: "Enregistrement…", saved: "Enregistrée", skipped: state.message, failed: `Échec : ${state.message}`, pending: "" }[state.status]}
      </span>
    )}
  </span>
);

export default ImportPom;
