package com.vulnverse.service;

import com.vulnverse.client.MavenCentralClient;
import com.vulnverse.client.OsvClient;
import com.vulnverse.entity.Dependance;
import com.vulnverse.entity.ResultatAnalyse;
import com.vulnverse.entity.ResultatCorrections;
import org.springframework.stereotype.Service;
import java.io.IOException;

@Service
public class AnalyseService {
    private final OsvClient osv;
    private final MavenCentralClient central;

    public AnalyseService(OsvClient osv, MavenCentralClient central) {
        this.osv = osv;
        this.central = central;
    }

    public ResultatAnalyse analyserDependance(String groupId, String artifactId, String version) {
        Dependance dependance = new Dependance(
                champRequis("groupId", groupId),
                champRequis("artifactId", artifactId),
                champRequis("version", version));
        try {
            var vulnerabilites = osv.rechercher(dependance);
            String message = vulnerabilites.isEmpty()
                    ? "Aucune vulnérabilité recensée par OSV.dev pour cette version."
                    : "Vulnérabilités recensées par OSV.dev pour cette version.";
            return new ResultatAnalyse(dependance, true, message, vulnerabilites);
        } catch (IOException e) {
            throw new ConsultationImpossible("Analyse impossible : la consultation d’OSV.dev a échoué.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ConsultationImpossible("Analyse interrompue.", e);
        }
    }

    public ResultatCorrections rechercherCorrections(String groupId, String artifactId, String version) {
        return rechercherCorrections(analyserDependance(groupId, artifactId, version));
    }

    ResultatCorrections rechercherCorrections(ResultatAnalyse analyse) {
        Dependance actuelle = analyse.getDependance();
        int nombreActuel = analyse.getNombreVulnerabilites();
        var resultat = new ResultatCorrections();
        resultat.setDependanceActuelle(actuelle);
        resultat.setNombreVulnerabilitesActuelles(nombreActuel);
        MavenCentralClient.PageVersions page;
        try {
            page = central.rechercherVersions(actuelle.getGroupId(), actuelle.getArtifactId());
        } catch (java.io.FileNotFoundException e) {
            throw new ConsultationImpossible("Métadonnées de versions introuvables sur Maven Central pour cette dépendance.", e);
        } catch (IOException e) {
            throw new ConsultationImpossible("Versions Maven Central indisponibles. La comparaison des corrections est impossible.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ConsultationImpossible("Recherche interrompue.", e);
        }
        if (page.versions().isEmpty()) {
            resultat.setMessage("Dépendance introuvable dans l’index Maven Central.");
            return resultat;
        }
        var candidates = SmartFixAdvisor.selectionner(page.versions(), actuelle.getVersion());
        for (String candidate : candidates) {
            var comparaison = analyserDependance(actuelle.getGroupId(), actuelle.getArtifactId(), candidate);
            resultat.getSuggestions().add(SmartFixAdvisor.comparer(candidate, nombreActuel,
                    comparaison.getNombreVulnerabilites()));
        }
        String message = candidates.isEmpty()
                ? "Aucune version supérieure dans les résultats consultés."
                : "Comparaison des avis OSV disponibles. Compatibilité applicative à vérifier.";
        if (page.tronquee()) {
            message += " Recherche Maven Central partielle : d’autres publications existent.";
        }
        resultat.setMessage(message);
        return resultat;
    }

    public static final class ConsultationImpossible extends IllegalStateException {
        private ConsultationImpossible(String message, Exception cause) {
            super(message, cause);
        }
    }

    private String champRequis(String nom, String valeur) {
        if (valeur == null || valeur.isBlank()) {
            throw new IllegalArgumentException("Le champ " + nom + " est obligatoire.");
        }
        return valeur.strip();
    }
}
