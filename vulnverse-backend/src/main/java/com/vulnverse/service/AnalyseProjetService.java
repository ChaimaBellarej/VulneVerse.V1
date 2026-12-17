package com.vulnverse.service;

import com.vulnverse.entity.Dependance;
import com.vulnverse.security.Identite;
import com.vulnverse.entity.ResultatAnalyse;
import com.vulnverse.entity.ResultatAnalyseProjet;
import com.vulnverse.entity.ResultatAnalyseProjet.BilanDependance;
import com.vulnverse.repository.ProjetRepository;
import org.springframework.stereotype.Service;

import java.util.NoSuchElementException;

@Service
public class AnalyseProjetService {
    private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(AnalyseProjetService.class);
    private final ProjetRepository projets;
    private final AnalyseService analyses;

    private final HistoriqueAnalyses historique;

    public AnalyseProjetService(ProjetRepository projets, AnalyseService analyses, HistoriqueAnalyses historique) {
        this.historique = historique;
        this.projets = projets;
        this.analyses = analyses;
    }

    public ResultatAnalyseProjet analyserProjet(long projetId, boolean avecCorrections, String cleExecution) {
        String execution = cleExecution == null ? java.util.UUID.randomUUID().toString() : java.util.UUID.fromString(cleExecution).toString();
        if (cleExecution != null) {
            if (!execution.equalsIgnoreCase(cleExecution)) throw new IllegalArgumentException("Clé d’exécution UUID invalide.");
            var deja = historique.dejaEnregistree(projetId, execution, avecCorrections);
            if (deja.isPresent()) return deja.get();
        }
        var debut = java.time.Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        var projet = projets.chargerPourAnalyse(projetId, Identite.id()).orElseThrow(() ->
                new NoSuchElementException("Projet introuvable pour l’identifiant " + projetId + "."));
        var bilans = projet.getDependances().stream()
                .map(dependance -> analyser(dependance, avecCorrections)).toList();
        return historique.enregistrer(execution, debut, avecCorrections, new ResultatAnalyseProjet(projet.getId(), projet.getNom(), bilans));
    }

    private BilanDependance analyser(Dependance dependance, boolean avecCorrections) {
        ResultatAnalyse analyse;
        try {
            analyse = analyses.analyserDependance(dependance.getGroupId(), dependance.getArtifactId(), dependance.getVersion());
        } catch (AnalyseService.ConsultationImpossible | IllegalArgumentException e) {
            return new BilanDependance(dependance, null, null, e.getMessage(), null);
        }
        if (!avecCorrections) {
            return new BilanDependance(dependance, analyse, null, null, null);
        }
        try {
            var corrections = analyses.rechercherCorrections(analyse);
            return new BilanDependance(dependance, analyse, corrections, null, null);
        } catch (AnalyseService.ConsultationImpossible e) {
            LOG.warn("SmartFix projet étape=corrections dépendanceId={} cause={} type={}", dependance.getId(),
                    e.getMessage(), e.getCause().getClass().getSimpleName());
            return new BilanDependance(dependance, analyse, null, null, e.getMessage());
        }
    }
}
