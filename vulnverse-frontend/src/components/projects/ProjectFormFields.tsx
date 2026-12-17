import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ProjectFormErrors, ProjectFormValues } from "@/hooks/useProjects";

type ProjectFormFieldsProps = {
  values: ProjectFormValues;
  errors: ProjectFormErrors;
  onChange: (field: keyof ProjectFormValues, value: string) => void;
  idPrefix: string;
  autoFocus?: boolean;
  disabled?: boolean;
  /** "template": the Smart Home form look (sign-in card of the template), used by the creation page. */
  variant?: "dialog" | "template";
};

const fieldClassName = "rounded-[9px] border-transparent vv-control focus-visible:ring-offset-0";
/** Inputs of the template's sign-up form: h-10 rounded-md bg-background ring-1 ring-border px-3, ring on focus. */
const templateFieldClassName =
  "rounded-md border-0 bg-background px-3 text-sm ring-1 ring-border placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-0";

/** Name and description fields shared by the creation page and the edit dialog. */
const ProjectFormFields = ({ values, errors, onChange, idPrefix, autoFocus = false, disabled = false, variant = "dialog" }: ProjectFormFieldsProps) => {
  const nameId = `${idPrefix}-name`;
  const descriptionId = `${idPrefix}-description`;
  const template = variant === "template";
  const field = template ? templateFieldClassName : fieldClassName;
  const invalid = template ? "ring-danger focus-visible:ring-danger/60" : "border-accent";
  const errorText = template ? "flex items-center gap-1.5 text-xs text-danger" : "text-xs text-accent";
  const label = template ? "text-sm font-normal text-muted-foreground" : "text-foreground";
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={nameId} className={label}>Nom du projet <span className={template ? "text-danger" : "text-accent"} aria-hidden="true">*</span></Label>
        <Input
          id={nameId}
          value={values.name}
          autoFocus={autoFocus}
          disabled={disabled}
          required
          placeholder="ex. mon-service-java"
          autoComplete="off"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${nameId}-error` : undefined}
          className={cn(field, "h-10", !template && "font-mono", errors.name && invalid)}
          onChange={(event) => onChange("name", event.target.value)}
        />
        {errors.name && <p id={`${nameId}-error`} className={errorText}>{errors.name}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor={descriptionId} className={label}>Description <span className="font-normal text-muted-foreground">(facultative)</span></Label>
        <Textarea
          id={descriptionId}
          value={values.description}
          rows={3}
          disabled={disabled}
          placeholder="À quoi sert ce projet Java ?"
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? `${descriptionId}-error` : undefined}
          className={cn(field, template ? "min-h-[96px] resize-y py-2.5" : "resize-y", errors.description && invalid)}
          onChange={(event) => onChange("description", event.target.value)}
        />
        {errors.description && <p id={`${descriptionId}-error`} className={errorText}>{errors.description}</p>}
      </div>
    </div>
  );
};

export default ProjectFormFields;
