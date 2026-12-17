import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEPENDENCY_LIMITS } from "@/lib/mavenCoordinates";
import { cn } from "@/lib/utils";
import type { DependencyInput } from "@/types/vulnverse";

type DependencyFormFieldsProps = {
  values: DependencyInput;
  errors: Partial<Record<keyof DependencyInput, string>>;
  onChange: (field: keyof DependencyInput, value: string) => void;
  idPrefix: string;
  autoFocus?: boolean;
};

const fields: { key: keyof DependencyInput; label: string; example: string; hint: string; max: number }[] = [
  { key: "groupId", label: "groupId", example: "org.apache.logging.log4j", hint: "L’organisation qui publie la bibliothèque, souvent un nom de domaine inversé.", max: DEPENDENCY_LIMITS.groupIdMax },
  { key: "artifactId", label: "artifactId", example: "log4j-core", hint: "Le nom de la bibliothèque elle-même, au sein de ce groupe.", max: DEPENDENCY_LIMITS.artifactIdMax },
  { key: "version", label: "version", example: "2.14.1", hint: "La version précise utilisée par votre projet, telle qu’indiquée dans le pom.xml.", max: DEPENDENCY_LIMITS.versionMax },
];

/** Live "groupId:artifactId:version" preview; empty parts show as placeholders. */
export const CoordinatesPreview = ({ values, id }: { values: DependencyInput; id?: string }) => {
  const part = (value: string, placeholder: string) =>
    value.trim() ? <span className="text-foreground">{value.trim()}</span> : <span className="text-muted-foreground/60">{placeholder}</span>;
  return (
    <div id={id} className="rounded-xl border border-border bg-background/60 px-4 py-3">
      <p className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">Coordonnées Maven</p>
      <p className="break-all font-mono text-[13px]" aria-live="polite">
        {part(values.groupId, "groupId")}
        <span className="text-accent">:</span>
        {part(values.artifactId, "artifactId")}
        <span className="text-accent">:</span>
        {part(values.version, "version")}
      </p>
    </div>
  );
};

/** groupId, artifactId and version fields with short explanations, shared by the add page and the edit dialog. */
const DependencyFormFields = ({ values, errors, onChange, idPrefix, autoFocus = false }: DependencyFormFieldsProps) => (
  <div className="space-y-5">
    {fields.map((field, index) => {
      const id = `${idPrefix}-${field.key}`;
      const error = errors[field.key];
      return (
        <div key={field.key} className="space-y-2">
          <Label htmlFor={id} className="font-mono text-foreground">
            {field.label} <span className="font-sans text-accent" aria-hidden="true">*</span>
          </Label>
          <Input
            id={id}
            value={values[field.key]}
            required
            autoFocus={autoFocus && index === 0}
            autoComplete="off"
            spellCheck={false}
            maxLength={field.max + 20}
            placeholder={field.example}
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
            className={cn("h-11 rounded-[9px] border-transparent vv-control font-mono focus-visible:ring-offset-0", error && "border-accent")}
            onChange={(event) => onChange(field.key, event.target.value)}
          />
          <p id={`${id}-hint`} className="text-[11px] leading-relaxed text-muted-foreground">
            {field.hint} Exemple : <span className="font-mono">{field.example}</span>
          </p>
          {error && <p id={`${id}-error`} className="text-xs text-accent">{error}</p>}
        </div>
      );
    })}
  </div>
);

export default DependencyFormFields;
