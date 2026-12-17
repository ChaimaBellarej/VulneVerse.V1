import { graphqlRequest } from "@/lib/graphql/client";

export const MAX_POM_BYTES = 1024 * 1024;

export type PomEntryStatus = "ready" | "unresolved" | "invalid" | "duplicate";

export type PomEntry = {
  /** Position in project/dependencies (stable id for the preview). */
  index: number;
  groupId: string | null;
  artifactId: string | null;
  /** Resolved version, or null when it could not be determined. */
  version: string | null;
  /** Version as written in the file (e.g. "${log4j.version}"), null when absent. */
  rawVersion: string | null;
  scope: string | null;
  optional: boolean;
  status: PomEntryStatus;
  /** Why the entry cannot be imported as is (unresolved, invalid, duplicate), in plain words. */
  reason: string | null;
  /** Where the version comes from, for the preview. */
  versionSource: "declared" | "property" | "dependencyManagement" | "parent" | "bom" | null;
  origine: string | null;
  /** Same groupId:artifactId declared several times (all occurrences are flagged). */
  conflict: boolean;
};

export type ParsedPom = {
  projectName: string;
  groupId: string | null;
  artifactId: string | null;
  version: string | null;
  entries: PomEntry[];
  /** Plain-language notes on what this POM relies on but the browser cannot resolve. */
  notes: string[];
};

export class PomError extends Error {}

/* ---------- XML helpers (namespace-agnostic: Maven POMs use a default namespace) ---------- */

const children = (element: Element | null, name: string) => (element ? Array.from(element.children).filter((child) => child.localName === name) : []);
const child = (element: Element | null, name: string) => children(element, name)[0] ?? null;
const text = (element: Element | null, name: string) => {
  const value = child(element, name)?.textContent?.trim();
  return value ? value : null;
};

type Resolution = {
  dependances: Array<Pick<PomEntry, "groupId" | "artifactId" | "version"> & { source: PomEntry["versionSource"]; origine: string | null; erreur: string | null }>;
  avertissements: string[];
};

export const parsePom = async (content: string): Promise<ParsedPom> => {
  if (new Blob([content]).size > MAX_POM_BYTES) throw new PomError("Le POM dépasse 1 Mo.");
  if (/<!DOCTYPE|<!ENTITY/i.test(content)) throw new PomError("Les DTD et entités personnalisées sont interdites.");
  const document = new DOMParser().parseFromString(content, "application/xml");
  const project = document.documentElement;
  if (project.localName !== "project" || document.getElementsByTagName("parsererror").length)
    throw new PomError("Le fichier doit être un POM Maven XML valide.");
  const parent = child(project, "parent");
  const groupId = text(project, "groupId") ?? text(parent, "groupId");
  const artifactId = text(project, "artifactId");
  const version = text(project, "version") ?? text(parent, "version");
  const { resoudrePom } = await graphqlRequest<{ resoudrePom: Resolution }>(
    "query ResoudrePom($contenu: String!) { resoudrePom(contenu: $contenu) { avertissements dependances { groupId artifactId version source origine erreur } } }",
    { contenu: content },
  );
  const direct = children(child(project, "dependencies"), "dependency");
  if (direct.length !== resoudrePom.dependances.length) throw new PomError("La réponse ne correspond pas aux dépendances du POM.");
  const notes = [...resoudrePom.avertissements];
  if (parent) notes.unshift("Parent Maven · " + ["groupId", "artifactId", "version"].map(key => text(parent, key) ?? "?").join(":"));
  if (child(project, "profiles")) notes.push("Les profils Maven ne sont pas activés.");
  if (child(project, "modules")) notes.push("Seules les dépendances directes de ce fichier sont présentées.");
  const entries: PomEntry[] = resoudrePom.dependances.map((dep, index) => ({
    index, groupId: dep.groupId, artifactId: dep.artifactId, version: dep.version,
    versionSource: dep.source, origine: dep.origine, reason: dep.erreur, conflict: false,
    rawVersion: text(direct[index], "version"), optional: text(direct[index], "optional") === "true",
    scope: text(direct[index], "scope"), status: dep.version && !dep.erreur ? "ready" : "unresolved",
  }));

  // Duplicates: an identical repeated declaration is not imported twice; the same library with
  // different versions is flagged on every occurrence (Maven keeps the last one).
  const seen = new Map<string, PomEntry>();
  const byLibrary = new Map<string, PomEntry[]>();
  entries.forEach((entry) => {
    if (!entry.groupId || !entry.artifactId) return;
    const library = `${entry.groupId}:${entry.artifactId}`;
    byLibrary.set(library, [...(byLibrary.get(library) ?? []), entry]);
    if (entry.status !== "ready") return;
    const exact = `${library}:${entry.version}`;
    if (seen.has(exact)) {
      entry.status = "duplicate";
      entry.reason = "Déclaration identique répétée dans le POM : elle ne sera importée qu’une fois.";
    } else {
      seen.set(exact, entry);
    }
  });
  byLibrary.forEach((list) => {
    if (new Set(list.map((entry) => entry.version)).size > 1) list.forEach((entry) => (entry.conflict = true));
  });

  return { projectName: artifactId ?? text(project, "name") ?? "projet-maven", groupId, artifactId, version, entries, notes };
};

/** Reads a dropped/selected file as text, with the same size limit. */
export const readPomFile = async (file: File): Promise<string> => {
  if (file.size > MAX_POM_BYTES) throw new PomError("Ce fichier dépasse 1 Mo : ce n’est probablement pas un pom.xml.");
  if (!/\.xml$/i.test(file.name) && !/^pom/i.test(file.name)) throw new PomError("Choisissez un fichier pom.xml (extension .xml).");
  return file.text();
};
