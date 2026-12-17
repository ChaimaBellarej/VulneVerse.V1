import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronFirst, ChevronLast, LogOut, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { VulnVerseSymbol, VulnVerseWordmark } from "@/components/VulnVerseLogo";
import { cn } from "@/lib/utils";
import { appRoutes, isNavGroup, navEntries, profileNavItem, type AppNavGroup, type AppNavItem } from "./navigation";
import { initialsOf, useSession } from "@/auth/sessionContext";
import { useSignOut } from "@/auth/useSignOut";

type SidebarProps = {
  /** "desktop" is the collapsible rail inside the frame; "mobile" is the content of the slide-in drawer. */
  variant: "desktop" | "mobile";
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  onClose?: () => void;
};

/** Link row of the Smart Home sidebar (components/sidebar.tsx): white pill with brand text when active. */
const rowClassName =
  "group flex w-full items-center gap-3 rounded-xl px-3 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80";
const idleClassName = "text-white/90 hover:bg-white/10";
const activeClassName = "bg-white text-brand";

/** Wraps an item in a tooltip only when the rail is collapsed and its label is hidden. */
const WithTooltip = ({ label, show, children }: { label: string; show: boolean; children: React.ReactElement }) =>
  show ? (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" className="vulnverse-theme border-border bg-popover text-foreground">{label}</TooltipContent>
    </Tooltip>
  ) : (
    children
  );

/** Sub-pages keep their section highlighted: every /projects/… page (creation, steps) is under "Mes projets". */
const isActivePath = (pathname: string, to: string) => {
  if (pathname === to) return true;
  if (to === appRoutes.projects) return pathname.startsWith(`${to}/`);
  if (to === appRoutes.analysesDependency) return pathname === appRoutes.analyses;
  return false;
};

const NavLink = ({ item, collapsed, onNavigate }: { item: AppNavItem; collapsed: boolean; onNavigate?: () => void }) => {
  const { pathname } = useLocation();
  const active = isActivePath(pathname, item.to);
  return (
    <WithTooltip label={item.label} show={collapsed}>
      <Link
        to={item.to}
        onClick={onNavigate}
        aria-label={collapsed ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        className={cn(rowClassName, collapsed && "justify-center", active ? activeClassName : idleClassName)}
      >
        <item.icon aria-hidden="true" className={cn("size-5 flex-none", active ? "text-brand" : "text-white")} />
        {!collapsed && <span className="truncate text-sm">{item.label}</span>}
      </Link>
    </WithTooltip>
  );
};

/** A folded section (advanced tools): opened while one of its pages is displayed, which alone gets the white pill. */
const NavGroup = ({ group, collapsed, onNavigate }: { group: AppNavGroup; collapsed: boolean; onNavigate?: () => void }) => {
  const { pathname } = useLocation();
  const activeChild = group.children.find((child) => isActivePath(pathname, child.to));
  const [open, setOpen] = useState(Boolean(activeChild));
  const expanded = open || Boolean(activeChild);
  const id = `nav-group-${group.label.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase()}`;

  // Collapsed rail: no room for the sub-list, the icon opens the section's current (or first) page.
  if (collapsed) return <NavLink item={{ label: group.label, to: (activeChild ?? group.children[0]).to, icon: group.icon }} collapsed onNavigate={onNavigate} />;

  return (
    <div>
      <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setOpen(!expanded)} className={cn(rowClassName, idleClassName)}>
        <group.icon aria-hidden="true" className="size-5 flex-none text-white" />
        <span className="flex-1 truncate text-left text-sm">{group.label}</span>
        <ChevronDown aria-hidden="true" className={cn("size-4 flex-none transition-transform duration-200", expanded && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.ul
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="ml-4 mt-1 flex flex-col gap-1 overflow-hidden border-l border-white/20 pl-1.5"
          >
            {group.children.map((child) => {
              const active = child === activeChild;
              return (
                <li key={child.to}>
                  <Link
                    to={child.to}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80",
                      active ? activeClassName : "text-white/80 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <child.icon aria-hidden="true" className={cn("size-4 flex-none", active ? "text-brand" : "text-white/90")} />
                    <span className="truncate">{child.label}</span>
                  </Link>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

/**
 * VulnVerse navigation in the Smart Home sidebar: brand gradient, logo tile and collapse button,
 * links, and the bottom card (here the signed-in account and the real sign-out).
 */
const AppSidebar = ({ variant, collapsed = false, onToggleCollapsed, onNavigate, onClose }: SidebarProps) => {
  const { user } = useSession();
  const { signOut: endSession, signingOut } = useSignOut();
  // Real sign-out: deconnecter, then back to /login.
  const signOut = () => {
    onNavigate?.();
    void endSession();
  };

  return (
    <aside
      aria-label="Navigation principale"
      className={cn(
        "bg-sidebar-gradient flex h-full flex-col text-white transition-[width] duration-300",
        variant === "desktop" ? cn("rounded-l-3xl", collapsed ? "w-20" : "w-60") : "w-full rounded-r-3xl",
      )}
    >
      <div className={cn("flex items-center gap-2 px-4 py-5", collapsed ? "flex-col" : "justify-between")}>
        <Link
          to={appRoutes.dashboard}
          onClick={onNavigate}
          aria-label="VulnVerse — vue d’ensemble"
          className="flex min-w-0 items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {collapsed ? <VulnVerseSymbol className="size-10" tone="onBrand" /> : <VulnVerseWordmark className="h-8 w-auto" tone="onBrand" />}
        </Link>
        {variant === "desktop" && onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Déployer la barre latérale" : "Réduire la barre latérale"}
            aria-pressed={collapsed}
            className="rounded-lg bg-white/20 p-1.5 hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            {collapsed ? <ChevronLast className="size-5" aria-hidden="true" /> : <ChevronFirst className="size-5" aria-hidden="true" />}
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Fermer la navigation" className="rounded-lg bg-white/20 p-1.5 hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80">
            <X className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Navigation de l’application" className="mt-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <ul className="flex flex-col gap-1 px-3">
          {navEntries.map((entry) => (
            <li key={entry.label}>
              {isNavGroup(entry) ? <NavGroup group={entry} collapsed={collapsed} onNavigate={onNavigate} /> : <NavLink item={entry} collapsed={collapsed} onNavigate={onNavigate} />}
            </li>
          ))}
          <li>
            <NavLink item={profileNavItem} collapsed={collapsed} onNavigate={onNavigate} />
          </li>
        </ul>
      </nav>

      <div className="px-3 pb-5 pt-2">
        <div className={cn("rounded-2xl bg-white/10 p-3", collapsed && "flex justify-center p-2")}>
          {!collapsed && user && (
            <div className="mb-3 flex min-w-0 items-center gap-2">
              <span className="grid size-8 flex-none place-items-center rounded-full bg-white/20 text-xs font-semibold">{initialsOf(user.nom)}</span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium leading-5">{user.nom}</span>
                <span className="block truncate text-[11px] leading-4 text-white/75">{user.email}</span>
              </span>
            </div>
          )}
          <WithTooltip label="Déconnexion" show={collapsed}>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              aria-label={collapsed ? "Déconnexion" : undefined}
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg bg-white/20 text-xs font-medium transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-70",
                collapsed ? "p-2" : "h-8 w-full",
              )}
            >
              <LogOut className="size-4" aria-hidden="true" />
              {!collapsed && <span>{signingOut ? "Déconnexion…" : "Déconnexion"}</span>}
            </button>
          </WithTooltip>
        </div>
      </div>
    </aside>
  );
};

export default AppSidebar;
