package com.vulnverse.entity;

import java.util.List;

public record ResultatAnalyseProjet(long projetId, String nomProjet, List<BilanDependance> resultats,
                                  Long analyseId, String dateAnalyse) {
    public ResultatAnalyseProjet(long projetId, String nomProjet, List<BilanDependance> resultats) {
        this(projetId, nomProjet, resultats, null, null);
    }

    public ResultatAnalyseProjet {
        resultats = List.copyOf(resultats);
    }

    public int getNombreDependances() {
        return resultats.size();
    }

    public int getNombreAnalysees() {
        return (int) resultats.stream().filter(bilan -> bilan.analyse() != null).count();
    }

    public int getNombreEchecs() {
        return getNombreDependances() - getNombreAnalysees();
    }

    public int getNombreVulnerabilitesTotal() {
        return resultats.stream().filter(bilan -> bilan.analyse() != null)
                .mapToInt(bilan -> bilan.analyse().getNombreVulnerabilites()).sum();
    }

    public record BilanDependance(Dependance dependance, ResultatAnalyse analyse, ResultatCorrections corrections,
                                  String erreur, String erreurCorrections) {}
}
