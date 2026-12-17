import { graphqlRequest } from "./client";
import type { Dependance } from "./dependencies";
import { CORRECTIONS_FIELDS, type ResultatCorrections } from "./smartfix";

/**
 * Analysis operations of docs/backend-contract/schema.graphqls (F6.3A). Both are Queries that make the
 * backend call OSV.dev: they are only sent on an explicit user action, never on render or navigation.
 * analyserProjet runs with avecCorrections: false by default; `corrections` / `erreurCorrections` are only requested
 * (and filled by the backend) when the user explicitly asks for an analysis with corrections (F6.3B).
 */

export type Vulnerabilite = { id: string; resume: string | null; details: string | null; referenceUrl: string | null; gravite: string | null };

export type ResultatAnalyse = {
  dependance: Dependance;
  analyseEffectuee: boolean;
  nombreVulnerabilites: number;
  vulnerabilites: Vulnerabilite[];
  message: string;
};

export type BilanDependance = {
  dependance: Dependance;
  analyse: ResultatAnalyse | null;
  erreur: string | null;
  /** Only present in an analysis with corrections. */
  corrections?: ResultatCorrections | null;
  erreurCorrections?: string | null;
};

export type ResultatAnalyseProjet = {
  analyseId: string;
  dateAnalyse: string;
  projetId: string;
  nomProjet: string;
  nombreDependances: number;
  nombreAnalysees: number;
  nombreEchecs: number;
  nombreVulnerabilitesTotal: number;
  resultats: BilanDependance[];
};

const RESULTAT_FIELDS = `dependance { id groupId artifactId version } analyseEffectuee nombreVulnerabilites vulnerabilites { id resume details referenceUrl gravite } message`;

export const analyserDependance = async (groupId: string, artifactId: string, version: string): Promise<ResultatAnalyse> => {
  const data = await graphqlRequest<{ analyserDependance: ResultatAnalyse }>(
    `query AnalyserDependance($groupId: String!, $artifactId: String!, $version: String!) { analyserDependance(groupId: $groupId, artifactId: $artifactId, version: $version) { ${RESULTAT_FIELDS} } }`,
    { groupId, artifactId, version },
  );
  return data.analyserDependance;
};

export const analyserProjet = async (projetId: string, avecCorrections = false): Promise<ResultatAnalyseProjet> => {
  const correctionFields = avecCorrections ? ` corrections { ${CORRECTIONS_FIELDS} } erreurCorrections` : "";
  const data = await graphqlRequest<{ analyserProjet: ResultatAnalyseProjet }>(
    `query AnalyserProjet($projetId: ID!, $avecCorrections: Boolean, $cle: ID!) { analyserProjet(projetId: $projetId, avecCorrections: $avecCorrections, cleExecution: $cle) { analyseId dateAnalyse projetId nomProjet nombreDependances nombreAnalysees nombreEchecs nombreVulnerabilitesTotal resultats { dependance { id groupId artifactId version } analyse { ${RESULTAT_FIELDS} } erreur${correctionFields} } } }`,
    { projetId, avecCorrections, cle: crypto.randomUUID() },
  );
  return data.analyserProjet;
};

export type SavedSummary = {
  id: string;
  dateAnalyse: string;
  etat: string;
  applicable: boolean;
  avecCorrections: boolean;
};
export type SavedAnalysis = SavedSummary & { bilan: ResultatAnalyseProjet };
type ProjectState = { projetId: string; derniere: SavedSummary | null; actuelle: SavedAnalysis | null };
type Dashboard = {
  nombreProjets: number;
  nombreDependances: number;
  nombreAvisObserves: number | null;
  dependancesSignalees: number;
  dependancesNonEvaluees: number;
  projets: ProjectState[];
};

const SUMMARY = "id dateAnalyse etat applicable avecCorrections";
const BILAN = `bilan {
  analyseId dateAnalyse projetId nomProjet nombreDependances nombreAnalysees nombreEchecs nombreVulnerabilitesTotal
  resultats {
    dependance { id groupId artifactId version } analyse { ${RESULTAT_FIELDS} }
    corrections { ${CORRECTIONS_FIELDS} } erreur erreurCorrections
  }
}`;

export async function tableauAnalyses() {
  const data = await graphqlRequest<{ tableauAnalyses: Dashboard }>(`query Tableau {
    tableauAnalyses {
      nombreProjets nombreDependances nombreAvisObserves dependancesSignalees dependancesNonEvaluees
      projets { projetId derniere { ${SUMMARY} } actuelle { ${SUMMARY} ${BILAN} } }
    }
  }`);
  return data.tableauAnalyses;
}

export async function historiqueAnalyses(projetId: string) {
  const data = await graphqlRequest<{ historiqueAnalyses: SavedSummary[] }>(
    `query Historique($projetId: ID!) { historiqueAnalyses(projetId: $projetId) { ${SUMMARY} } }`, { projetId },
  );
  return data.historiqueAnalyses;
}

export async function derniereAnalyse(projetId: string) {
  const data = await graphqlRequest<{ derniereAnalyse: SavedAnalysis | null }>(
    `query Derniere($projetId: ID!) { derniereAnalyse(projetId: $projetId) { ${SUMMARY} ${BILAN} } }`, { projetId },
  );
  return data.derniereAnalyse;
}

export async function obtenirAnalyse(id: string) {
  const data = await graphqlRequest<{ obtenirAnalyse: SavedAnalysis }>(
    `query Analyse($id: ID!) { obtenirAnalyse(id: $id) { ${SUMMARY} ${BILAN} } }`, { id },
  );
  return data.obtenirAnalyse;
}
