import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  current: 1 | 2 | 3 | 4;
  hasProject?: boolean;
  hasDependencies?: boolean;
  hasAnalysis?: boolean;
};

/** Guided steps of a project (Projet → POM → Analyse → Corrections), as one compact line. */
export default function ProjectSteps({ current, hasProject, hasDependencies, hasAnalysis }: Props) {
  const completed = [hasProject, hasDependencies, hasAnalysis, false];
  return (
    <ol aria-label="Parcours du projet" className="flex flex-wrap items-center gap-x-2 gap-y-2">
      {["Projet", "POM", "Analyse", "Corrections"].map((name, index) => {
        const active = current === index + 1;
        const done = completed[index] && !active;
        return (
          <li key={name} aria-current={active ? "step" : undefined} className="flex items-center gap-2">
            {index > 0 && <span aria-hidden="true" className="h-px w-5 bg-border sm:w-8" />}
            <span className={cn("flex h-8 items-center gap-2 rounded-full pl-1 pr-3 text-[13px]", active ? "bg-accent/10 text-foreground ring-1 ring-accent/50" : "text-muted-foreground")}>
              <span aria-hidden="true" className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px]", active ? "bg-accent text-accent-foreground" : done ? "bg-success/15 text-success" : "border border-border")}>
                {done ? <Check size={13} /> : index + 1}
              </span>
              {name}
            </span>
            <span className="sr-only">{active ? " — étape actuelle" : done ? " — terminée" : " — à venir"}</span>
          </li>
        );
      })}
    </ol>
  );
}
