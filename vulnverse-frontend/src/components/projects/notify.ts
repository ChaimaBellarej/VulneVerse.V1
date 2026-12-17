import { toast } from "sonner";

/**
 * Success message in the VulnVerse theme. The toaster renders in a portal outside the
 * themed wrapper, so the toast carries the theme class itself to pick up the same tokens.
 */
export const notifySuccess = (message: string, description?: string) =>
  toast.success(message, { description, className: "vulnverse-theme !rounded-2xl !border-border !bg-card !text-foreground" });

/** Warning in the same theme (e.g. a sign-out the server could not confirm). */
export const notifyWarning = (message: string, description?: string) =>
  toast.warning(message, { description, className: "vulnverse-theme !rounded-2xl !border-border !bg-card !text-foreground" });
