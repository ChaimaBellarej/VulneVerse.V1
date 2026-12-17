package com.vulnverse.service;

import com.vulnverse.entity.*;
import com.vulnverse.entity.AnalyseArchivee.Resume;
import com.vulnverse.repository.AnalyseRepository;
import com.vulnverse.repository.ProjetRepository;
import com.vulnverse.security.Identite;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class HistoriqueAnalyses {
    private final ProjetRepository projets;
    private final AnalyseRepository archives;

    public HistoriqueAnalyses(ProjetRepository projets, AnalyseRepository archives) {
        this.projets = projets;
        this.archives = archives;
    }

    // Chaque champ est préfixé par sa longueur, même si une coordonnée contient un séparateur.
    private String empreinte(List<Dependance> dependances) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            dependances.stream().sorted(Comparator.comparing(Dependance::getId)).forEach(dep -> {
                for (String champ : List.of(dep.getId().toString(), dep.getGroupId(), dep.getArtifactId(), dep.getVersion())) {
                    byte[] octets = champ.getBytes(StandardCharsets.UTF_8);
                    digest.update(java.nio.ByteBuffer.allocate(4).putInt(octets.length).array());
                    digest.update(octets);
                }
            });
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    public Optional<ResultatAnalyseProjet> dejaEnregistree(long projet, String execution, boolean corrections) {
        return archives.findByProjet_IdAndProjet_Utilisateur_IdAndExecution(projet, Identite.id(), execution)
                .map(a -> {
                    if (a.isAvecCorrections() != corrections) throw new IllegalArgumentException("Clé utilisée pour un autre mode d’analyse.");
                    return a.relire();
                });
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResultatAnalyseProjet enregistrer(String execution, Instant debut, boolean corrections, ResultatAnalyseProjet bilan) {
        var projet = projets.verrouillerPourSauvegarde(bilan.projetId(), Identite.id()).orElseThrow(HistoriqueAnalyses::absent);
        var existant = dejaEnregistree(bilan.projetId(), execution, corrections);
        if (existant.isPresent()) return existant.get();
        var dependances = bilan.resultats().stream().map(ResultatAnalyseProjet.BilanDependance::dependance).toList();
        return archives.saveAndFlush(new AnalyseArchivee(projet, execution, debut, corrections, empreinte(dependances), bilan)).relire();
    }

    public List<Resume> historique(long projetId) {
        long utilisateur = Identite.id();
        var projet = projets.chargerPourAnalyse(projetId, utilisateur).orElseThrow(HistoriqueAnalyses::absent);
        String configuration = empreinte(projet.getDependances());
        return archives.findByProjet_IdAndProjet_Utilisateur_IdOrderByDateDescIdDesc(projetId, utilisateur)
                .stream().map(a -> a.resume(configuration)).toList();
    }

    public Resume derniere(long projetId) {
        long utilisateur = Identite.id();
        var projet = projets.chargerPourAnalyse(projetId, utilisateur).orElseThrow(HistoriqueAnalyses::absent);
        return derniere(projet, utilisateur, empreinte(projet.getDependances()));
    }

    private Resume derniere(Projet projet, long utilisateur, String configuration) {
        return archives.findFirstByProjet_IdAndProjet_Utilisateur_IdOrderByDateDescIdDesc(projet.getId(), utilisateur)
                .map(a -> a.resume(configuration)).orElse(null);
    }

    public Resume obtenir(long id) {
        var archive = archive(id);
        return archive.resume(empreinte(archive.getProjet().getDependances()));
    }

    public ResultatAnalyseProjet bilan(long id) {
        return archive(id).relire();
    }

    private AnalyseArchivee archive(long id) {
        return archives.findByIdAndProjet_Utilisateur_Id(id, Identite.id()).orElseThrow(HistoriqueAnalyses::absent);
    }

    private static NoSuchElementException absent() {
        return new NoSuchElementException("Projet ou analyse introuvable.");
    }

    public record EtatProjet(long projetId, String nomProjet, int nombreDependances, Resume derniere, Resume actuelle) {}
    public record Tableau(int nombreProjets, int nombreDependances, Integer nombreAvisObserves,
                         int dependancesSignalees, int dependancesNonEvaluees, List<EtatProjet> projets) {}

    public Tableau tableau() {
        long utilisateur = Identite.id();
        var etats = new ArrayList<EtatProjet>();
        int dependances = 0, evaluees = 0, avis = 0, signalees = 0;
        for (var projet : projets.findByUtilisateur_IdOrderByIdAsc(utilisateur)) {
            int nombre = projet.getDependances().size();
            String configuration = empreinte(projet.getDependances());
            var derniere = derniere(projet, utilisateur, configuration);
            Resume actuelle = derniere;
            if (derniere != null && !derniere.applicable()) {
                actuelle = archives.findFirstByProjet_IdAndProjet_Utilisateur_IdAndConfigurationOrderByDateDescIdDesc(
                        projet.getId(), utilisateur, configuration).map(a -> a.resume(configuration)).orElse(null);
            }
            etats.add(new EtatProjet(projet.getId(), projet.getNom(), nombre, derniere, actuelle));
            dependances += nombre;
            if (actuelle != null) {
                evaluees += actuelle.nombreAnalysees();
                avis += actuelle.nombreVulnerabilitesTotal();
                signalees += actuelle.dependancesSignalees();
            }
        }
        return new Tableau(etats.size(), dependances, evaluees == 0 ? null : avis, signalees, dependances - evaluees, etats);
    }
}
