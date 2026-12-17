package com.vulnverse.entity;

import java.util.List;

public class ResultatAnalyse {
    private final Dependance dependance;
    private final boolean analyseEffectuee;
    private final String message;
    private final List<Vulnerabilite> vulnerabilites;

    public ResultatAnalyse(Dependance dependance, boolean analyseEffectuee, String message, List<Vulnerabilite> vulnerabilites) {
        this.dependance = dependance;
        this.analyseEffectuee = analyseEffectuee;
        this.message = message;
        this.vulnerabilites = List.copyOf(vulnerabilites);
    }

    public Dependance getDependance() {
        return dependance;
    }

    public boolean isAnalyseEffectuee() {
        return analyseEffectuee;
    }

    public String getMessage() {
        return message;
    }

    public List<Vulnerabilite> getVulnerabilites() {
        return vulnerabilites;
    }

    public int getNombreVulnerabilites() {
        return vulnerabilites.size();
    }
}
