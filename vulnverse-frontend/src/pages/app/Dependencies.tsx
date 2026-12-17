import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Box, FolderGit2, Plus, Search, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LoadError, LoadingRows } from "@/components/app/DataState";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import DependencyRowActions from "@/components/dependencies/DependencyRowActions";
import DeleteDependencyDialog from "@/components/dependencies/DeleteDependencyDialog";
import EditDependencyDialog from "@/components/dependencies/EditDependencyDialog";
import { useAllDependencies, type RealDependency } from "@/hooks/useDependencies";
import { formatCoordinates } from "@/lib/mavenCoordinates";

type SortKey = "artifact-asc" | "artifact-desc" | "group-asc";

const sortLabels: Record<SortKey, string> = {
  "artifact-asc": "artifactId · A → Z",
  "artifact-desc": "artifactId · Z → A",
  "group-asc": "groupId · A → Z",
};

const compare: Record<SortKey, (a: RealDependency, b: RealDependency) => number> = {
  "artifact-asc": (a, b) => a.artifactId.localeCompare(b.artifactId) || a.version.localeCompare(b.version),
  "artifact-desc": (a, b) => b.artifactId.localeCompare(a.artifactId) || a.version.localeCompare(b.version),
  "group-asc": (a, b) => a.groupId.localeCompare(b.groupId) || a.artifactId.localeCompare(b.artifactId),
};

const ALL = "all";
const triggerClassName = "h-11 w-full rounded-[9px] border-transparent vv-control focus:ring-offset-0";
const contentClassName = "vulnverse-theme rounded-xl border-border bg-card text-foreground";
const itemClassName = "rounded-lg focus:bg-muted focus:text-foreground";

/**
 * Global "Dépendances Maven" page: the real dependencies of every project of the signed-in user
 * (listerProjets + listerDependancesProjet per project), searchable, filterable and editable.
 */
const Dependencies = () => {
  const { data, projects, isPending, isError, error, refetch, isFetching } = useAllDependencies();
  const all = useMemo(() => data ?? [], [data]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("artifact-asc");
  const [editing, setEditing] = useState<RealDependency | null>(null);
  const [deleting, setDeleting] = useState<RealDependency | null>(null);

  // The project filter lives in the URL (?project=id) so a project page can link to it.
  const requested = searchParams.get("project");
  const projectFilter = requested && projects.some((project) => project.id === requested) ? requested : ALL;
  const filteredProject = projects.find((project) => project.id === projectFilter);
  const setProjectFilter = (value: string) => setSearchParams(value === ALL ? {} : { project: value }, { replace: true });

  const inProject = useMemo(() => (projectFilter === ALL ? all : all.filter((dependency) => dependency.projetId === projectFilter)), [all, projectFilter]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return inProject.filter((dependency) => formatCoordinates(dependency).toLowerCase().includes(needle)).sort(compare[sort]);
  }, [inProject, query, sort]);

  const counter = query ? `${visible.length} résultat${visible.length > 1 ? "s" : ""} sur ${inProject.length}` : `${inProject.length} dépendance${inProject.length > 1 ? "s" : ""}`;

  const renderEmpty = () => {
    if (all.length === 0) {
      return (
        <EmptyState icon={Box} title="Aucune dépendance enregistrée" text={projects.length ? "Ajoutez des dépendances Maven depuis la page d’un projet." : "Créez d’abord un projet, puis ajoutez-y ses dépendances Maven."}>
          <Button asChild variant="lime" className="rounded-[9px]"><Link to={appRoutes.projects}><FolderGit2 /> Voir mes projets</Link></Button>
        </EmptyState>
      );
    }
    if (inProject.length === 0 && filteredProject) {
      return (
        <EmptyState icon={Box} title={`${filteredProject.nom} n’a aucune dépendance`} text="Ajoutez une première dépendance Maven à ce projet.">
          <Button asChild variant="lime" className="rounded-[9px]"><Link to={appRoutes.projectNewDependency(filteredProject.id)}><Plus /> Ajouter une dépendance</Link></Button>
        </EmptyState>
      );
    }
    return (
      <EmptyState icon={SearchX} title={`Aucune dépendance ne correspond à « ${query.trim()} »`} text="La recherche porte sur le groupId, l’artifactId et la version.">
        <Button variant="outline" className="rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground" onClick={() => setQuery("")}>Effacer la recherche</Button>
      </EmptyState>
    );
  };

  return (
    <div className="space-y-6">
      <motion.header {...reveal(0)} className="max-w-2xl pb-2">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.01em] text-foreground sm:text-[26px]">Dépendances Maven</h1>
        <p className="mt-1 text-[13.5px] text-foreground/80 sm:text-[14px]">Consultez et gérez les bibliothèques utilisées dans vos projets Java.</p>
      </motion.header>

      {all.length > 0 && (
        <motion.section {...reveal(1)} aria-label="Recherche, filtre et tri" className="app-panel grid grid-cols-1 gap-3 p-3 md:grid-cols-[minmax(0,1fr)_200px_190px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="dependency-search" className="sr-only">Rechercher par groupId, artifactId ou version</label>
            <Input
              id="dependency-search"
              type="search"
              value={query}
              placeholder="groupId, artifactId ou version…"
              autoComplete="off"
              spellCheck={false}
              className="h-11 rounded-[9px] border-transparent vv-control pl-10 pr-10 font-mono text-[13px] focus-visible:ring-offset-0"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Effacer la recherche" className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger aria-label="Filtrer par projet" className={triggerClassName}><SelectValue /></SelectTrigger>
            <SelectContent className={contentClassName}>
              <SelectItem value={ALL} className={itemClassName}>Tous les projets</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id} className={`${itemClassName} font-mono text-[13px]`}>{project.nom}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}>
            <SelectTrigger aria-label="Trier les dépendances" className={triggerClassName}><SelectValue /></SelectTrigger>
            <SelectContent className={contentClassName}>
              {(Object.keys(sortLabels) as SortKey[]).map((key) => (
                <SelectItem key={key} value={key} className={itemClassName}>{sortLabels[key]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </motion.section>
      )}

      <motion.section {...reveal(2)} aria-labelledby="dependency-list-title" className="app-panel p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="dependency-list-title" className="text-base font-medium text-foreground">
            {filteredProject ? <>Dépendances de <span className="break-all font-mono">{filteredProject.nom}</span></> : "Toutes les dépendances"}
          </h2>
          <div className="flex items-center gap-3">
            {data && <span className="text-xs text-muted-foreground" role="status">{counter}</span>}
            {filteredProject && (
              <Button asChild variant="outline" size="sm" className="rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground">
                <Link to={appRoutes.projectNewDependency(filteredProject.id)}><Plus /> Ajouter</Link>
              </Button>
            )}
          </div>
        </div>

        {isPending ? (
          <LoadingRows label="Chargement de vos dépendances…" />
        ) : isError ? (
          <LoadError error={error} onRetry={refetch} retrying={isFetching} />
        ) : visible.length === 0 ? (
          renderEmpty()
        ) : (
          <>
            <div className="hidden lg:block">
              <table className="w-full border-separate border-spacing-y-1.5 text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th scope="col" className="px-4 pb-2 font-normal">Dépendance</th>
                    <th scope="col" className="px-4 pb-2 font-normal">Groupe Maven</th>
                    <th scope="col" className="px-4 pb-2 font-normal">Version</th>
                    <th scope="col" className="px-4 pb-2 font-normal">Projet</th>
                    <th scope="col" className="px-4 pb-2 text-right font-normal"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((dependency, index) => (
                    <tr key={dependency.id} className={`transition-colors hover:bg-muted/60 [&>td:first-child]:rounded-l-xl [&>td:last-child]:rounded-r-xl ${index % 2 === 0 ? "bg-[hsl(var(--vv-zebra))]" : ""}`}>
                      <td className="px-4 py-3">
                        <Link to={appRoutes.projectDependency(dependency.projetId, dependency.id)} className="rounded font-mono text-[13px] text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          {dependency.artifactId}
                        </Link>
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-3 font-mono text-[13px] text-muted-foreground" title={dependency.groupId}>{dependency.groupId}</td>
                      <td className="px-4 py-3 font-mono text-[13px] text-foreground">{dependency.version}</td>
                      <td className="px-4 py-3">
                        <Link to={appRoutes.project(dependency.projetId)} className="rounded font-mono text-[12px] text-muted-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          {dependency.projetNom}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <DependencyRowActions<RealDependency> dependency={dependency} viewTo={appRoutes.projectDependency(dependency.projetId, dependency.id)} label={`${dependency.artifactId} ${dependency.version} (${dependency.projetNom})`} onEdit={setEditing} onDelete={setDeleting} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-2.5 lg:hidden">
              {visible.map((dependency) => (
                <li key={dependency.id} className="app-row p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={appRoutes.projectDependency(dependency.projetId, dependency.id)} className="font-mono text-sm text-foreground underline-offset-4 hover:text-accent hover:underline">
                        {dependency.artifactId} <span className="text-muted-foreground">{dependency.version}</span>
                      </Link>
                      <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{dependency.groupId}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
                    <Link to={appRoutes.project(dependency.projetId)} className="flex min-w-0 items-center gap-1.5 break-all font-mono text-[12px] text-muted-foreground hover:text-accent">
                      <FolderGit2 className="h-3.5 w-3.5 flex-none" aria-hidden="true" /> {dependency.projetNom}
                    </Link>
                    <DependencyRowActions<RealDependency> dependency={dependency} viewTo={appRoutes.projectDependency(dependency.projetId, dependency.id)} label={`${dependency.artifactId} ${dependency.version} (${dependency.projetNom})`} onEdit={setEditing} onDelete={setDeleting} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </motion.section>

      <EditDependencyDialog dependency={editing} onOpenChange={(open) => !open && setEditing(null)} />
      <DeleteDependencyDialog dependency={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </div>
  );
};

const EmptyState = ({ icon: Icon, title, text, children }: { icon: typeof Box; title: string; text: string; children: React.ReactNode }) => (
  <div className="flex flex-col items-center px-4 py-12 text-center">
    <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Icon className="h-6 w-6" aria-hidden="true" /></span>
    <p className="text-lg text-foreground">{title}</p>
    <p className="mt-2 max-w-sm text-sm text-muted-foreground">{text}</p>
    <div className="mt-6">{children}</div>
  </div>
);

export default Dependencies;
