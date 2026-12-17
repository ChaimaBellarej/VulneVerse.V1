package com.vulnverse.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "ANALYSE_DEPENDANCE")
public class AnalyseDependanceArchivee {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "analyse_id")
    private AnalyseArchivee analyse;
    @Column(name = "dependance_origine_id")
    private Long origine;
    @Column(name = "group_id", nullable = false)
    private String groupe;
    @Column(name = "artifact_id", nullable = false)
    private String artefact;
    @Column(nullable = false)
    private String version;
    @Column(name = "nb_avis")
    private Integer nombreAvis;
    @Column(name = "message_osv", columnDefinition = "LONGTEXT")
    private String message;
    @Column(columnDefinition = "LONGTEXT")
    private String erreur;
    @Column(name = "erreur_corrections", columnDefinition = "LONGTEXT")
    private String erreurCorrections;
    @ElementCollection
    @CollectionTable(name = "ANALYSE_AVIS", joinColumns = @JoinColumn(name = "ligne_id"))
    @OrderColumn(name = "position_avis")
    private List<Vulnerabilite> avis = new ArrayList<>();

    public record Corrections(String message, List<SuggestionCorrection> suggestions) {}
    @JdbcTypeCode(SqlTypes.JSON)
    private Corrections corrections;

    protected AnalyseDependanceArchivee() {}

    AnalyseDependanceArchivee(AnalyseArchivee analyse, ResultatAnalyseProjet.BilanDependance bilan) {
        this.analyse = analyse;
        var dep = bilan.dependance();
        origine = dep.getId();
        groupe = dep.getGroupId();
        artefact = dep.getArtifactId();
        version = dep.getVersion();
        erreur = bilan.erreur();
        erreurCorrections = bilan.erreurCorrections();
        if (bilan.analyse() != null) {
            nombreAvis = bilan.analyse().getNombreVulnerabilites();
            avis.addAll(bilan.analyse().getVulnerabilites());
            message = bilan.analyse().getMessage();
        }
        if (bilan.corrections() != null) {
            corrections = new Corrections(bilan.corrections().getMessage(), List.copyOf(bilan.corrections().getSuggestions()));
        }
    }

    ResultatAnalyseProjet.BilanDependance relire() {
        var dep = Dependance.instantane(origine, groupe, artefact, version);
        var coordonnees = new Dependance(groupe, artefact, version);
        var resultat = nombreAvis == null ? null : new ResultatAnalyse(coordonnees, true, message, avis);
        ResultatCorrections conseil = null;
        if (corrections != null) {
            conseil = new ResultatCorrections();
            conseil.setDependanceActuelle(coordonnees);
            conseil.setNombreVulnerabilitesActuelles(nombreAvis);
            conseil.setMessage(corrections.message());
            conseil.getSuggestions().addAll(corrections.suggestions());
        }
        return new ResultatAnalyseProjet.BilanDependance(dep, resultat, conseil, erreur, erreurCorrections);
    }
}
