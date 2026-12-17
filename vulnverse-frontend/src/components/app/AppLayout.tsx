import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import AppSidebar from "./AppSidebar";
import AppTopbar from "./AppTopbar";
import { useAppTheme } from "./appTheme";
import { appRoutes, getBreadcrumbs, getRealDependencyIdFromPath, getRealProjectIdFromPath } from "./navigation";
import { useProjectDetail } from "@/hooks/useProjects";
import { useDependencyDetail, useProjectDependencies } from "@/hooks/useDependencies";

const COLLAPSED_KEY = "vulnverse:sidebar-collapsed";
/** These pages have their own search field: the topbar one (projects by name) is hidden there. */
const pagesWithOwnSearch: string[] = [appRoutes.projects, appRoutes.vulnerabilities, appRoutes.dependencies];

const readCollapsed = () => {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
};

/**
 * Shell of every private VulnVerse page, after the Smart Home template's (dashboard)/layout.tsx:
 * a rounded card frame holding the gradient sidebar and the muted content area, which scrolls under
 * the sticky top bar. The routed page renders in <Outlet />.
 */
const AppLayout = () => {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Project (/projects/:id) from GraphQL.
  const realProjectId = getRealProjectIdFromPath(pathname);
  const realProject = useProjectDetail(realProjectId ?? undefined);
  const projectName = realProjectId
    ? realProject.isPending
      ? undefined
      : realProject.isError
        ? "Projet"
        : (realProject.data?.nom ?? null)
    : undefined;
  // Real dependency (/projects/:id/dependencies/:dependencyId): label from obtenirDependance (shared cache with the page).
  const realDependencyId = getRealDependencyIdFromPath(pathname);
  const realDependency = useDependencyDetail(realDependencyId ?? undefined);
  // Named only if it is listed under the project of the route (as the page itself checks).
  const realProjectDependencies = useProjectDependencies(realDependencyId ? (realProjectId ?? undefined) : undefined);
  const listedInProject = realProjectDependencies.data?.some((candidate) => candidate.id === realDependencyId) ?? false;
  const dependencyLabel = realDependencyId
    ? realProject.isPending || (realProject.data && (realDependency.isPending || realProjectDependencies.isPending))
      ? undefined
      : realProject.data === null
        ? null
        : realDependency.isError || realProjectDependencies.isError
          ? "Dépendance"
          : realDependency.data && listedInProject
            ? `${realDependency.data.artifactId} ${realDependency.data.version}`
            : null
    : undefined;
  const crumbs = getBreadcrumbs(pathname, projectName, dependencyLabel);
  const title = crumbs[crumbs.length - 1].label;

  // Restore the site title when leaving the private area (landing, login…).
  useEffect(() => {
    const siteTitle = document.title;
    return () => {
      document.title = siteTitle;
    };
  }, []);

  useEffect(() => {
    document.title = `${title} — VulnVerse`;
  }, [title]);

  // The content area is the scrolling element (not the window): back to the top on every page change.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
  }, [pathname]);

  // Template palette (dark by default, or light) for the shell and for the menus/dialogs Radix renders at the end of <body>.
  const [theme, setTheme] = useAppTheme();

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      try {
        window.localStorage.setItem(COLLAPSED_KEY, String(!current));
      } catch {
        // Storage unavailable (private mode): the preference just isn't remembered.
      }
      return !current;
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="vulnverse-theme app-shell min-h-dvh px-2 py-3 sm:px-4 sm:py-6">
        <div className="overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-border">
          <div className="flex h-[calc(100dvh-1.5rem)] sm:h-[calc(100dvh-3rem)]">
            <div className="hidden h-full flex-none lg:block">
              <AppSidebar variant="desktop" collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
            </div>

            <div
              ref={scrollRef}
              className="w-full min-w-0 flex-1 overflow-auto rounded-3xl bg-muted p-3 sm:p-5 md:px-7 md:py-7 lg:rounded-l-none lg:rounded-r-3xl xl:pb-7 xl:pt-0"
            >
              <AppTopbar crumbs={crumbs} theme={theme} onThemeChange={setTheme} onOpenMobileNav={() => setMobileOpen(true)} showSearch={!pagesWithOwnSearch.includes(pathname)} />
              <main id="main-content" tabIndex={-1} className="focus:outline-none">
                <Outlet />
              </main>
              {/* Credit kept from the template layout (MIT licence, see THIRD_PARTY_NOTICES.md). */}
              <p className="mt-6 text-xs text-muted-foreground">
                Interface basée sur le template Smart Home ©{" "}
                <a href="https://codescandy.com/" target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-foreground hover:underline">CodesCandy</a>
                , distribué par{" "}
                <a href="https://themewagon.com" target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-foreground hover:underline">ThemeWagon</a>
                .
              </p>
            </div>
          </div>
        </div>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="vulnverse-theme w-64 max-w-[85vw] border-0 bg-transparent p-0 [&>button]:hidden">
            <SheetTitle className="sr-only">Navigation VulnVerse</SheetTitle>
            <SheetDescription className="sr-only">Sections de l’espace de travail, compte et déconnexion.</SheetDescription>
            <AppSidebar variant="mobile" onNavigate={() => setMobileOpen(false)} onClose={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </MotionConfig>
  );
};

export default AppLayout;
