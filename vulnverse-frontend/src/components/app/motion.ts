/** Fade-up entrance used by the private pages, same values as the Dashboard's blocks. */
export const reveal = (index: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay: index * 0.07, ease: "easeOut" as const },
});

/** Accepts a plain date ("2026-12-06", read as local) or a full ISO instant from the backend ("2026-12-06T10:05:58Z"). */
export const formatDate = (value: string | null, fallback = "—") => {
  if (!value) return fallback;
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
};
