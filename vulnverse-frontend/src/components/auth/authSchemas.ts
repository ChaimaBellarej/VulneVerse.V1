import { z } from "zod";

const email = z
  .string()
  .trim()
  .min(1, { message: "Saisissez votre adresse e-mail." })
  .email({ message: "Cette adresse e-mail n’est pas valide." })
  .max(255, { message: "L’adresse e-mail est trop longue." });

export const passwordRules = [
  { label: "8 caractères minimum", test: (value: string) => value.length >= 8 },
  { label: "Une minuscule", test: (value: string) => /[a-z]/.test(value) },
  { label: "Une majuscule", test: (value: string) => /[A-Z]/.test(value) },
  { label: "Un chiffre", test: (value: string) => /[0-9]/.test(value) },
];

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { message: "Saisissez votre mot de passe." }),
});

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, { message: "Saisissez votre nom (2 caractères minimum)." }).max(80, { message: "Le nom est trop long." }),
    email,
    password: z
      .string()
      .max(72, { message: "Le mot de passe est trop long (72 caractères maximum)." })
      .refine((value) => passwordRules.every((rule) => rule.test(value)), { message: "Le mot de passe ne respecte pas toutes les règles." }),
    confirm: z.string().min(1, { message: "Confirmez votre mot de passe." }),
  })
  .refine((values) => values.password === values.confirm, { path: ["confirm"], message: "Les mots de passe ne correspondent pas." });

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

/** Keeps the first message for each field, for display under that field. */
export const toFieldErrors = <T extends string>(error: z.ZodError): FieldErrors<T> =>
  error.issues.reduce<FieldErrors<T>>((errors, issue) => {
    const field = issue.path[0] as T;
    return errors[field] ? errors : { ...errors, [field]: issue.message };
  }, {});
