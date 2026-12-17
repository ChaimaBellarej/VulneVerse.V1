import { Fragment, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, ChevronRight, LogOut, Menu, Moon, Search, Settings, Sun, User, UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { appRoutes, type Crumb } from "./navigation";
import type { AppTheme } from "./appTheme";
import { initialsOf, useSession } from "@/auth/sessionContext";
import { useSignOut } from "@/auth/useSignOut";
import { dependencyKeyOf, useSessionVulnerabilities } from "@/hooks/useSessionVulnerabilities";
import { cn } from "@/lib/utils";

type AppTopbarProps = {
  crumbs: Crumb[];
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  onOpenMobileNav: () => void;
  /** False on pages that have their own search field, to avoid two identical searches on one screen. */
  showSearch?: boolean;
};

/** Round icon buttons of the Smart Home top bar (components/topbar.tsx). */
const iconButton = "relative flex-none rounded-full p-2 text-foreground transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const menuClassName = "vulnverse-theme rounded-xl border-border bg-popover p-1.5 text-popover-foreground";
const menuItemClassName = "cursor-pointer rounded-lg focus:bg-muted focus:text-foreground";

/**
 * Alerts of this session: dependencies whose analysis (still current) reported critical or high advisories.
 * Read from memory only; the red dot appears only when there is at least one.
 */
const AlertsBell = () => {
  const { vulnerabilityRows } = useSessionVulnerabilities();
  const serious = vulnerabilityRows.filter((row) => row.level === "critical" || row.level === "high");
  const byDependency = new Map<string, { row: (typeof serious)[number]; critical: number; high: number }>();
  serious.forEach((row) => {
    const key = dependencyKeyOf(row);
    const entry = byDependency.get(key) ?? { row, critical: 0, high: 0 };
    if (row.level === "critical") entry.critical += 1;
    else entry.high += 1;
    byDependency.set(key, entry);
  });
  const alerts = [...byDependency.values()].sort((a, b) => b.critical - a.critical || b.high - a.high);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={alerts.length ? `Alertes : ${alerts.length} dépendance(s) avec des vulnérabilités critiques ou élevées` : "Alertes : aucune"} className={iconButton}>
          <Bell className="size-5" aria-hidden="true" />
          {/* Red count of the template, reserved here for real security alerts. */}
          {alerts.length > 0 && (
            <span aria-hidden="true" className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-medium text-white">
              {alerts.length > 9 ? "9+" : alerts.length}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="vulnverse-theme w-80 rounded-xl border-border bg-popover p-0 text-popover-foreground">
        <div className="border-b border-border px-4 py-3">
          <p className="text-sm font-medium">Alertes</p>
          <p className="text-xs text-muted-foreground">Vulnérabilités critiques ou élevées de vos analyses applicables.</p>
        </div>
        {alerts.length ? (
          <ul className="max-h-72 overflow-y-auto p-1.5">
            {alerts.slice(0, 6).map(({ row, critical, high }) => (
              <li key={dependencyKeyOf(row)} className="rounded-lg px-2.5 py-2 hover:bg-muted">
                <p className="truncate text-sm text-foreground">{row.coordinates.artifactId} <span className="font-mono text-xs text-muted-foreground">{row.coordinates.version}</span></p>
                <p className="text-xs text-muted-foreground">
                  {[critical && `${critical} critique${critical > 1 ? "s" : ""}`, high && `${high} élevée${high > 1 ? "s" : ""}`].filter(Boolean).join(" · ")} · {row.source.kind === "project" ? row.source.projetNom : "analyse ponctuelle"}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">Aucune vulnérabilité critique ou élevée dans les analyses applicables.</p>
        )}
        <div className="border-t border-border p-1.5">
          <Link to={appRoutes.vulnerabilities} className="block rounded-lg px-2.5 py-2 text-center text-sm text-brand hover:bg-muted">Voir toutes les vulnérabilités</Link>
        </div>
      </PopoverContent>
    </Popover>
  );
};

/** Theme row of the template's settings menu (components/theme-toggle.tsx), wired to the private-area palette. */
const ThemeToggle = ({ theme, onThemeChange }: { theme: AppTheme; onThemeChange: (theme: AppTheme) => void }) => {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={() => onThemeChange(dark ? "light" : "dark")}
      aria-label={dark ? "Thème sombre — passer au thème clair" : "Thème clair — passer au thème sombre"}
      className="flex w-full items-center justify-between rounded-md border border-border px-3 py-2 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span>Thème</span>
      <span className="inline-flex items-center gap-2">
        {dark ? "Sombre" : "Clair"} {dark ? <Moon className="size-4" aria-hidden="true" /> : <Sun className="size-4" aria-hidden="true" />}
      </span>
    </button>
  );
};

/**
 * Top bar of the Smart Home template: project search, the trail of nested pages, alerts,
 * settings (theme) and the account menu with the real sign-out.
 */
const AppTopbar = ({ crumbs, theme, onThemeChange, onOpenMobileNav, showSearch = true }: AppTopbarProps) => {
  const { user } = useSession();
  const { signOut, signingOut } = useSignOut();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  // Searches the user's real projects by name (Mes projets filters locally, nothing is sent).
  const search = (event: FormEvent) => {
    event.preventDefault();
    const needle = query.trim();
    navigate(needle ? `${appRoutes.projects}?${new URLSearchParams({ q: needle }).toString()}` : appRoutes.projects);
    setQuery("");
  };

  return (
    <header className="sticky top-0 z-30 mb-6 rounded-xl border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 lg:-mx-7 lg:rounded-none">
      <div className="flex h-16 items-center justify-between gap-3 px-4 md:px-7">
        <button type="button" onClick={onOpenMobileNav} className={cn(iconButton, "lg:hidden")} aria-label="Ouvrir la navigation">
          <Menu className="size-5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-4">
          {showSearch && (
            <form role="search" onSubmit={search} className="hidden min-w-0 max-w-xl flex-1 sm:block">
              <label className="relative block">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Search className="size-4" aria-hidden="true" />
                </span>
                <span className="sr-only">Rechercher un projet</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Rechercher un projet…"
                  autoComplete="off"
                  className="w-full rounded-full border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
            </form>
          )}

          {/* Trail only for nested pages (project › dependency…); top-level pages carry their own title. */}
          {crumbs.length > 1 && (
            <nav aria-label="Fil d’Ariane" className={cn("min-w-0", showSearch ? "hidden xl:block" : "hidden sm:block")}>
              <ol className="flex min-w-0 items-center gap-2 text-sm">
                {crumbs.map((crumb, index) => {
                  const last = index === crumbs.length - 1;
                  return (
                    <Fragment key={`${crumb.label}-${index}`}>
                      {index > 0 && <li aria-hidden="true" className="flex-none"><ChevronRight className="size-3.5 text-muted-foreground" /></li>}
                      <li className={last ? "min-w-0 truncate font-medium text-foreground" : "flex-none"} aria-current={last ? "page" : undefined}>
                        {last || !crumb.to ? (
                          <span className={last ? "" : "text-muted-foreground"}>{crumb.label}</span>
                        ) : (
                          <Link to={crumb.to} className="text-muted-foreground transition-colors hover:text-foreground">{crumb.label}</Link>
                        )}
                      </li>
                    </Fragment>
                  );
                })}
              </ol>
            </nav>
          )}
        </div>

        <div className="flex flex-none items-center gap-2">

          <AlertsBell />

          {/* Settings: theme of the private area (dark by default). */}
          <DropdownMenu>
            <DropdownMenuTrigger className={iconButton}>
              <Settings className="size-5" aria-hidden="true" />
              <span className="sr-only">Ouvrir les réglages</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn(menuClassName, "w-56")}>
              <DropdownMenuLabel>Réglages</DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem asChild className={menuItemClassName}>
                <Link to={appRoutes.profile}><UserRound className="mr-2 size-4" aria-hidden="true" /> Mon compte</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <div className="px-2 py-1.5">
                <ThemeToggle theme={theme} onThemeChange={onThemeChange} />
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Account */}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Ouvrir le menu du compte${user ? ` — ${user.nom}` : ""}`}
              className="flex-none rounded-full p-1.5 transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Avatar className="size-8" aria-hidden="true">
                <AvatarFallback className="bg-brand text-xs font-semibold text-brand-foreground">{initialsOf(user?.nom ?? "")}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn(menuClassName, "w-60")}>
              <DropdownMenuLabel className="flex items-start gap-2 font-normal">
                <User className="mt-0.5 size-4 flex-none" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Connecté en tant que</span>
                  <span className="block truncate text-sm text-foreground">{user?.nom}</span>
                  <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem asChild className={menuItemClassName}>
                <Link to={appRoutes.profile}><UserRound className="mr-2 size-4" aria-hidden="true" /> Mon compte</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem disabled={signingOut} onSelect={() => void signOut()} className={cn(menuItemClassName, "text-destructive focus:text-destructive")}>
                <LogOut className="mr-2 size-4" aria-hidden="true" /> {signingOut ? "Déconnexion…" : "Déconnexion"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
};

export default AppTopbar;
