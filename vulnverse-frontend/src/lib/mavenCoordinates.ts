import { z } from "zod";
import type { DependencyInput } from "@/types/vulnverse";

/**
 * Maven coordinates rules, shared by the real dependency forms and the demonstration workspace.
 *
 * Aligned on the backend (ajouterDependance / modifierDependance, checked over HTTP in F6.2B):
 * each field is required, trimmed, at most 255 characters; no uniqueness rule.
 * Two format checks are stricter than the server and kept on purpose: no inner whitespace and no ":",
 * because neither can appear in a valid Maven coordinate and ":" separates groupId:artifactId:version.
 */
export const DEPENDENCY_LIMITS = { groupIdMax: 255, artifactIdMax: 255, versionMax: 255 } as const;

const coordinate = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, { message: `Le champ ${label} est obligatoire.` })
    .max(max, { message: `Le champ ${label} ne peut pas dépasser ${max} caractères.` })
    .refine((value) => !/\s/.test(value), { message: `Le champ ${label} ne doit pas contenir d’espace.` })
    .refine((value) => !value.includes(":"), { message: `Le champ ${label} ne doit pas contenir « : », qui sépare les coordonnées Maven.` });

export const dependencyInputSchema = z.object({
  groupId: coordinate("groupId", DEPENDENCY_LIMITS.groupIdMax),
  artifactId: coordinate("artifactId", DEPENDENCY_LIMITS.artifactIdMax),
  version: coordinate("version", DEPENDENCY_LIMITS.versionMax),
});

export type DependencyFieldErrors = Partial<Record<keyof DependencyInput, string>>;

export const validateDependencyInput = (input: DependencyInput): DependencyFieldErrors => {
  const result = dependencyInputSchema.safeParse(input);
  const errors: DependencyFieldErrors = {};
  if (!result.success) {
    result.error.issues.forEach((issue) => {
      const field = issue.path[0] as keyof DependencyInput;
      errors[field] ??= issue.message;
    });
  }
  return errors;
};

export const formatCoordinates = ({ groupId, artifactId, version }: DependencyInput) => `${groupId}:${artifactId}:${version}`;

export const trimCoordinates = (input: DependencyInput): DependencyInput => ({ groupId: input.groupId.trim(), artifactId: input.artifactId.trim(), version: input.version.trim() });
