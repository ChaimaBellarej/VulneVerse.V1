package com.vulnverse.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "ANALYSE_PROJET")
public class AnalyseArchivee {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "projet_id")
    private Projet projet;
    @Column(name = "execution_id", length = 36, nullable = false)
    private String execution;
    @Column(name = "date_analyse", columnDefinition = "TIMESTAMP(6)", nullable = false)
    private Instant date;
    @Column(name = "nom_projet", columnDefinition = "LONGTEXT", nullable = false)
    private String nomProjet;
    @Column(name = "configuration_hash", length = 64, nullable = false)
    private String configuration;
    @Column(name = "avec_corrections", nullable = false)
    private boolean avecCorrections;
    @Column(length = 16, nullable = false)
    private String etat;
    @Column(name = "nb_dependances") private int nombreDependances;
    @Column(name = "nb_analysees") private int nombreAnalysees;
    @Column(name = "nb_echecs") private int nombreEchecs;
    @Column(name = "nb_avis") private int nombreAvis;
    @Column(name = "nb_signalees") private int nombreSignalees;
    @OneToMany(mappedBy = "analyse", cascade = CascadeType.PERSIST)
    @OrderBy("id ASC")
    private List<AnalyseDependanceArchivee> lignes = new ArrayList<>();

    protected AnalyseArchivee() {}

    public AnalyseArchivee(Projet projet, String execution, Instant date, boolean avecCorrections,
                           String configuration, ResultatAnalyseProjet bilan) {
        this.projet = projet;
        this.execution = execution;
        this.date = date;
        this.avecCorrections = avecCorrections;
        this.configuration = configuration;
        nomProjet = bilan.nomProjet();
        nombreDependances = bilan.getNombreDependances();
        nombreAnalysees = bilan.getNombreAnalysees();
        nombreEchecs = bilan.getNombreEchecs();
        nombreAvis = bilan.getNombreVulnerabilitesTotal();
        etat = "REUSSIE";
        for (var ligne : bilan.resultats()) {
            lignes.add(new AnalyseDependanceArchivee(this, ligne));
            if (ligne.analyse() != null && ligne.analyse().getNombreVulnerabilites() > 0) nombreSignalees++;
            if (ligne.erreur() != null || ligne.erreurCorrections() != null) etat = "PARTIELLE";
        }
        if (nombreDependances > 0 && nombreAnalysees == 0) etat = "ECHOUEE";
    }

    public record Resume(long id, long projetId, String nomProjet, String dateAnalyse, String etat,
                         boolean avecCorrections, boolean applicable, int nombreDependances, int nombreAnalysees,
                         int nombreEchecs, int nombreVulnerabilitesTotal, int dependancesSignalees) {}

    public Resume resume(String configurationActuelle) {
        return new Resume(id, projet.getId(), nomProjet, date.toString(), etat, avecCorrections,
                configuration.equals(configurationActuelle), nombreDependances, nombreAnalysees, nombreEchecs,
                nombreAvis, nombreSignalees);
    }

    public ResultatAnalyseProjet relire() {
        return new ResultatAnalyseProjet(projet.getId(), nomProjet, lignes.stream().map(AnalyseDependanceArchivee::relire).toList(), id, date.toString());
    }

    public boolean isAvecCorrections() { return avecCorrections; }
    public Projet getProjet() { return projet; }
}
