package com.vulnverse.entity;

public class SuggestionCorrection {
    private String versionCandidate;
    private int nombreVulnerabilites;
    private int diminutionAvis;
    private String message;

    public String getVersionCandidate() {
        return versionCandidate;
    }

    public void setVersionCandidate(String versionCandidate) {
        this.versionCandidate = versionCandidate;
    }

    public int getNombreVulnerabilites() {
        return nombreVulnerabilites;
    }

    public void setNombreVulnerabilites(int nombreVulnerabilites) {
        this.nombreVulnerabilites = nombreVulnerabilites;
    }

    public int getDiminutionAvis() {
        return diminutionAvis;
    }

    public void setDiminutionAvis(int diminutionAvis) {
        this.diminutionAvis = diminutionAvis;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
