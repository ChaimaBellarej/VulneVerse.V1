import { useState, type ComponentProps, type ReactNode } from "react";
import { AlertTriangle, Check, CheckCircle2, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type FieldProps = Omit<ComponentProps<"input">, "id"> & { id: string; label: string; icon: LucideIcon; error?: string; hint?: ReactNode };

/**
 * Lilac rounded field with a small white icon on the left, as in the reference design. The label stays available
 * to assistive technologies (visually the placeholder plays its part); the error is announced and linked through
 * aria-describedby.
 */
export const AuthField = ({ id, label, icon: Icon, error, hint, className, ...props }: FieldProps) => (
  <div>
    <label htmlFor={id} className="sr-only">{label}</label>
    <div className="vv-field" data-invalid={Boolean(error)}>
      <Icon className="ml-4 mr-3 size-[18px] flex-none text-white" strokeWidth={2} aria-hidden="true" />
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} placeholder={label} className={cn("pr-5", className)} {...props} />
    </div>
    {hint}
    {error && <p id={`${id}-error`} className="mt-1.5 px-4 text-xs font-medium text-[var(--auth-error)]">{error}</p>}
  </div>
);

/** Same field for passwords, with a show/hide toggle on the right. */
export const PasswordField = ({ id, label, icon: Icon, error, hint, ...props }: FieldProps) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className="vv-field" data-invalid={Boolean(error)}>
        <Icon className="ml-4 mr-3 size-[18px] flex-none text-white" strokeWidth={2} aria-hidden="true" />
        <input id={id} type={visible ? "text" : "password"} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} placeholder={label} {...props} />
        <button
          type="button"
          className="vv-focus mr-1.5 grid size-8 flex-none place-items-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white"
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {hint}
      {error && <p id={`${id}-error`} className="mt-1.5 px-4 text-xs font-medium text-[var(--auth-error)]">{error}</p>}
    </div>
  );
};

/** Live checklist of the password rules, shown under the sign-up password field. */
export const PasswordRules = ({ rules, className }: { rules: { label: string; met: boolean }[]; className?: string }) => (
  <ul className={cn("mt-2 grid grid-cols-[1.3fr_1fr] gap-x-3 gap-y-1 px-4 text-[11.5px]", className)} aria-label="Règles du mot de passe">
    {rules.map((rule) => (
      <li key={rule.label} className={cn("flex items-center gap-1.5 transition-colors", rule.met ? "text-[#1f7a4d]" : "text-[#6f6580]")}>
        <Check className={cn("size-3 flex-none transition-opacity", !rule.met && "opacity-30")} aria-hidden="true" />
        {rule.label}
        <span className="sr-only">{rule.met ? " : respecté" : " : à compléter"}</span>
      </li>
    ))}
  </ul>
);

/** Server answer above or under a form: an error (announced immediately) or a confirmation. */
export const FormAlert = ({ tone, children, className }: { tone: "error" | "success"; children: ReactNode; className?: string }) => (
  <div
    role={tone === "error" ? "alert" : "status"}
    className={cn(
      "mt-4 flex gap-2.5 rounded-xl px-4 py-3 text-[13px] leading-snug",
      tone === "error" ? "bg-[#fbe9ee] text-[#7a1631]" : "bg-[#e7f5ed] text-[#185c3a]",
      className,
    )}
  >
    {tone === "error" ? <AlertTriangle className="mt-px size-4 flex-none" aria-hidden="true" /> : <CheckCircle2 className="mt-px size-4 flex-none" aria-hidden="true" />}
    <p>{children}</p>
  </div>
);
