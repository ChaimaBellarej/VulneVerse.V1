package com.vulnverse.entity;

import java.util.ArrayList;
import java.util.List;

public class ResultatCorrections {
    private Dependance dependanceActuelle;
    private int nombreVulnerabilitesActuelles;
    private final List<SuggestionCorrection> suggestions = new ArrayList<>();
    private String message;

    public Dependance getDependanceActuelle() {
        return dependanceActuelle;
    }

    public void setDependanceActuelle(Dependance dependanceActuelle) {
        this.dependanceActuelle = dependanceActuelle;
    }

    public int getNombreVulnerabilitesActuelles() {
        return nombreVulnerabilitesActuelles;
    }

    public void setNombreVulnerabilitesActuelles(int nombreVulnerabilitesActuelles) {
        this.nombreVulnerabilitesActuelles = nombreVulnerabilitesActuelles;
    }

    public List<SuggestionCorrection> getSuggestions() {
        return suggestions;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
