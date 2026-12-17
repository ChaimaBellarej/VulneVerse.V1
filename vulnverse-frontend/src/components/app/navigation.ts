import { Box, FolderGit2, House, ScanText, Shield, SlidersHorizontal, UserRound, Wand2, type LucideIcon } from "lucide-react";

export type AppNavItem = { label: string; to: string; icon: LucideIcon };
/** A sidebar entry: a link, or a section that unfolds into links (like the "Scans" group of the dashboard design). */
export type AppNavGroup = { label: string; icon: LucideIcon; children: AppNavItem[] };
export type AppNavEntry = AppNavItem | AppNavGroup;
export const isNavGroup = (entry: AppNavEntry): entry is AppNavGroup => "children" in entry;
export type Crumb = { label: string; to?: string };

/** Private-area routes. Icons match the ones the landing page's security preview already uses. */
export const appRoutes = {
  dashboard: "/dashboard",
  /** Main path: drop a pom.xml, review, import, analyse. */
  importPom: "/import-pom",
  projects: "/projects",
  newProject: "/projects/new",
  /** A real project of the signed-in user (obtenirProjet). */
  project: (id: string) => `/projects/${id}`,
  /** Form to add a dependency to a real project (ajouterDependance). */
  projectNewDependency: (id: string) => `/projects/${id}/dependencies/new`,
  /** One real dependency, under the real project it was listed in (obtenirDependance). */
  projectDependency: (projectId: string, dependencyId: string) => `/projects/${projectId}/dependencies/${dependencyId}`,
  /** Real global analysis of a project (analyserProjet, avecCorrections: false). */
  projectPom: (id: string) => `/projects/${id}/pom`,
  projectSmartFix: (id: string) => `/projects/${id}/smartfix`,
  projectAnalysis: (id: string) => `/projects/${id}/analysis`,
  /** Real dependencies of all the user's projects. */
  dependencies: "/dependencies",
  analyses: "/analyses",
  /** Every advisory of the analyses obtained in this session (memory only), in one table. */
  vulnerabilities: "/vulnerabilities",
  /** Real single-dependency analysis (analyserDependance), optionally prefilled with coordinates. */
  analysesDependency: "/analyses/dependency",
  /** Prefilled real analysis; `origin` keeps the saved dependency it comes from, for the way back. */
  analysesDependencyFor: (
    { groupId, artifactId, version }: { groupId: string; artifactId: string; version: string },
    origin?: { projectId: string; dependencyId: string },
  ) => `/analyses/dependency?${new URLSearchParams({ groupId, artifactId, version, ...(origin ?? {}) }).toString()}`,
  /** Real SmartFix (rechercherCorrections), optionally prefilled with free coordinates. */
  smartfix: "/smartfix",
  smartfixFor: ({ groupId, artifactId, version }: { groupId: string; artifactId: string; version: string }) =>
    `/smartfix?${new URLSearchParams({ groupId, artifactId, version }).toString()}`,
  /** Real SmartFix for a saved dependency (checked against the backend before any use). */
  smartfixForDependency: (projectId: string, dependencyId: string) => `/smartfix?${new URLSearchParams({ projectId, dependencyId }).toString()}`,
  profile: "/profile",
} as const;

/**
 * Sidebar: the three everyday pages, then the advanced tools (folded by default). Creating a project lives
 * in "Mes projets"; the pom.xml import, the analysis and SmartFix of a project live in its guided steps.
 */
export const navEntries: AppNavEntry[] = [
  { label: "Vue d’ensemble", to: appRoutes.dashboard, icon: House },
  { label: "Mes projets", to: appRoutes.projects, icon: FolderGit2 },
  { label: "Vulnérabilités", to: appRoutes.vulnerabilities, icon: Shield },
  {
    label: "Outils avancés",
    icon: SlidersHorizontal,
    children: [
      { label: "Analyse indépendante", to: appRoutes.analysesDependency, icon: ScanText },
      { label: "SmartFix indépendant", to: appRoutes.smartfix, icon: Wand2 },
      { label: "Dépendances", to: appRoutes.dependencies, icon: Box },
    ],
  },
];

const navLinks = navEntries.flatMap((entry) => (isNavGroup(entry) ? entry.children : [entry]));

export const profileNavItem: AppNavItem = { label: "Mon compte", to: appRoutes.profile, icon: UserRound };

const projectSubPages: Record<string, string> = {
  "dependencies/new": "Ajouter une dépendance",
  analysis: "Analyse du projet",
  pom: "Importer le POM",
  smartfix: "Corrections SmartFix",
};

/** Real dependency id in /projects/:id/dependencies/:dependencyId ("new" excluded), or null. */
export const getRealDependencyIdFromPath = (path: string) => {
  const match = path.match(/^\/projects\/[^/]+\/dependencies\/([^/]+)$/);
  return match && match[1] !== "new" ? decodeURIComponent(match[1]) : null;
};

/** Real project id in /projects/:id[/…] (list and creation form excluded), or null. */
export const getRealProjectIdFromPath = (path: string) => {
  const match = path.match(/^\/projects\/([^/]+)/);
  return match && match[1] !== "new" ? decodeURIComponent(match[1]) : null;
};

/**
 * Breadcrumb trail for a private-area path. The last crumb is the page title.
 * `projectName` / `dependencyLabel` describe the project and dependency in the path:
 * a string, null when they do not exist, undefined while unknown (loading).
 */
export const getBreadcrumbs = (path: string, projectName?: string | null, dependencyLabel?: string | null): Crumb[] => {
  if (path === appRoutes.newProject) return [{ label: "Mes projets", to: appRoutes.projects }, { label: "Nouveau projet" }];

  const realId = getRealProjectIdFromPath(path);
  if (realId) {
    const label = projectName === undefined ? "Chargement…" : (projectName ?? "Projet introuvable");
    const subPath = path.slice(appRoutes.project(realId).length + 1);
    if (!subPath) return [{ label: "Mes projets", to: appRoutes.projects }, { label }];
    const projectCrumb = { label, to: appRoutes.project(realId) };
    const dependencyCrumb = getRealDependencyIdFromPath(path)
      ? { label: dependencyLabel === undefined ? "Chargement…" : (dependencyLabel ?? "Dépendance introuvable") }
      : { label: projectSubPages[subPath] ?? "Page introuvable" };
    return [{ label: "Mes projets", to: appRoutes.projects }, projectCrumb, dependencyCrumb];
  }

  if (path === appRoutes.analyses) return [{ label: "Historique des analyses" }];
  if (path === appRoutes.analysesDependency) return [{ label: "Outils avancés" }, { label: "Analyse indépendante" }];
  if (path === appRoutes.smartfix) return [{ label: "Outils avancés" }, { label: "SmartFix" }];
  if (path === appRoutes.dependencies) return [{ label: "Outils avancés" }, { label: "Dépendances" }];

  const item = [...navLinks, profileNavItem].find((candidate) => candidate.to === path);
  return [{ label: item?.label ?? "Page introuvable" }];
};

/** Title shown in the browser tab and the "coming soon" screen. */
export const getPageTitle = (path: string, projectName?: string | null, dependencyLabel?: string | null) => {
  const crumbs = getBreadcrumbs(path, projectName, dependencyLabel);
  return crumbs[crumbs.length - 1].label;
};
