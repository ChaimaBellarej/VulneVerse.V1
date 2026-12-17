import type { DependencyAnalysisStatus, ProjectAnalysisStatus } from "@/types/vulnverse";
import { cn } from "@/lib/utils";

type Tone = "accent" | "success" | "warning" | "muted";

const toneClassName: Record<Tone, string> = {
  /* Security finding: the alert red of the Smart Home shell (the brand purple is for actions). */
  accent: "bg-danger/10 text-danger",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  muted: "border border-border text-muted-foreground",
};

const projectStatus: Record<ProjectAnalysisStatus, { label: string; tone: Tone }> = {
  completed: { label: "Analyse terminée", tone: "success" },
  vulnerable: { label: "Vulnérabilités recensées", tone: "accent" },
  notAnalyzed: { label: "Non analysé", tone: "muted" },
  error: { label: "Analyse en erreur", tone: "warning" },
  partial: { label: "Analyse à compléter", tone: "muted" },
};

const dependencyStatus: Record<DependencyAnalysisStatus, { label: string; tone: Tone }> = {
  vulnerable: { label: "Vulnérable", tone: "accent" },
  noAdvisory: { label: "Aucun avis connu", tone: "success" },
  notAnalyzed: { label: "Non analysée", tone: "muted" },
  error: { label: "Erreur d’analyse", tone: "warning" },
};

const Pill = ({ label, tone }: { label: string; tone: Tone }) => (
  <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium", toneClassName[tone])}>
    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
    {label}
  </span>
);

/** Same pill shape as the landing page's scan badges. */
export const ProjectStatusBadge = ({ status }: { status: ProjectAnalysisStatus }) => <Pill {...projectStatus[status]} />;

export const DependencyStatusBadge = ({ status }: { status: DependencyAnalysisStatus }) => <Pill {...dependencyStatus[status]} />;

/** Real dependencies: analyses are not stored by the backend, so no result exists until a real analysis runs. */
export const NoAnalysisBadge = () => <Pill label="Aucune analyse enregistrée" tone="muted" />;
