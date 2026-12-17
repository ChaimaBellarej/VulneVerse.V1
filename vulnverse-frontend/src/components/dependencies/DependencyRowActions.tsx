import { Link } from "react-router-dom";
import { ArrowUpRight, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const iconButton = "h-8 w-8 rounded-[8px] border-transparent vv-control vv-control-hover hover:text-foreground text-muted-foreground hover:bg-muted hover:text-foreground";

type DependencyRowActionsProps<T> = {
  dependency: T;
  /** Page of this dependency (/projects/:id/dependencies/:dependencyId). */
  viewTo: string;
  /** Accessible label suffix, e.g. "log4j-core 2.14.1 (payment-service)". */
  label: string;
  onEdit: (dependency: T) => void;
  onDelete: (dependency: T) => void;
};

/** View / edit / delete buttons for one dependency, shared by the project pages and the dependency lists. */
const DependencyRowActions = <T,>({ dependency, viewTo, label, onEdit, onDelete }: DependencyRowActionsProps<T>) => (
  <div className="flex items-center justify-end gap-2">
    <Button asChild variant="outline" size="icon" className={iconButton}>
      <Link to={viewTo} aria-label={`Voir ${label}`} title="Voir"><ArrowUpRight /></Link>
    </Button>
    <Button variant="outline" size="icon" className={iconButton} aria-label={`Modifier ${label}`} title="Modifier" onClick={() => onEdit(dependency)}>
      <Pencil />
    </Button>
    <Button variant="outline" size="icon" className={`${iconButton} hover:border-accent/50 hover:bg-accent/10 hover:text-accent`} aria-label={`Supprimer ${label}`} title="Supprimer" onClick={() => onDelete(dependency)}>
      <Trash2 />
    </Button>
  </div>
);

export default DependencyRowActions;
