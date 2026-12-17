import { motion } from "framer-motion";
import { Mail, RotateCw } from "lucide-react";
import { cardClassName, PageHeader } from "@/components/app/DashboardParts";
import { reveal } from "@/components/app/motion";
import { initialsOf, useSession } from "@/auth/sessionContext";
import { cn } from "@/lib/utils";

/**
 * "Mon compte", after the template's profile card (app/(dashboard)/profile): one card with the avatar initials,
 * the name and the e-mail returned by monProfil. The backend has no operation to edit the account, so nothing
 * is editable; sign-out stays in the sidebar.
 */
const Profile = () => {
  const { user, status, checkSession } = useSession();

  return (
    <div className="space-y-5">
      <PageHeader title="Mon compte" subtitle="Votre profil VulnVerse." />
      <motion.section {...reveal(1)} aria-label="Profil" className={cn(cardClassName, "max-w-2xl overflow-hidden p-0")}>
        <div aria-hidden="true" className="h-20 bg-sidebar-gradient sm:h-24" />
        <div className="px-5 pb-6 sm:px-6">
          {user ? (
            <>
              <span
                aria-hidden="true"
                className="-mt-9 grid size-[72px] place-items-center rounded-full bg-brand text-2xl font-semibold text-white ring-4 ring-card sm:-mt-10 sm:size-20"
              >
                {initialsOf(user.nom)}
              </span>
              <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-xl font-semibold text-foreground">{user.nom}</h2>
                  <p className="mt-1 flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="size-4 flex-none" aria-hidden="true" />
                    <span className="break-all">{user.email}</span>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs text-foreground">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
                  Connecté
                </span>
              </div>
            </>
          ) : status === "unreachable" ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 pt-5">
              <p className="text-sm text-muted-foreground">Impossible de charger votre profil.</p>
              <button
                type="button"
                onClick={() => void checkSession()}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-muted px-3 text-sm text-foreground transition-colors hover:bg-[hsl(var(--vv-control-active))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCw className="size-4" aria-hidden="true" /> Réessayer
              </button>
            </div>
          ) : (
            <div role="status" aria-label="Chargement du profil" className="animate-pulse">
              <span className="-mt-9 block size-[72px] rounded-full bg-muted ring-4 ring-card sm:-mt-10 sm:size-20" />
              <span className="mt-4 block h-5 w-44 rounded-md bg-muted" />
              <span className="mt-2 block h-4 w-60 max-w-full rounded-md bg-muted" />
            </div>
          )}
        </div>
      </motion.section>
    </div>
  );
};

export default Profile;
