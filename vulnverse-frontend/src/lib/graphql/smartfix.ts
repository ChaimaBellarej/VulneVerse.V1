import { graphqlRequest } from "./client";
import type { Dependance } from "./dependencies";

/**
 * SmartFix operation of docs/backend-contract/schema.graphqls (F6.3B). A Query that makes the backend
 * call OSV.dev and Maven Central: sent only on an explicit user action, never on render or navigation.
 */

export type SuggestionCorrection = { versionCandidate: string; nombreVulnerabilites: number; diminutionAvis: number; message: string };

export type ResultatCorrections = {
  dependanceActuelle: Dependance;
  nombreVulnerabilitesActuelles: number;
  suggestions: SuggestionCorrection[];
  message: string;
};

export const CORRECTIONS_FIELDS = "dependanceActuelle { id groupId artifactId version } nombreVulnerabilitesActuelles suggestions { versionCandidate nombreVulnerabilites diminutionAvis message } message";

export const rechercherCorrections = async (groupId: string, artifactId: string, version: string): Promise<ResultatCorrections> => {
  const data = await graphqlRequest<{ rechercherCorrections: ResultatCorrections }>(
    `query RechercherCorrections($groupId: String!, $artifactId: String!, $version: String!) { rechercherCorrections(groupId: $groupId, artifactId: $artifactId, version: $version) { ${CORRECTIONS_FIELDS} } }`,
    { groupId, artifactId, version },
  );
  return data.rechercherCorrections;
};
