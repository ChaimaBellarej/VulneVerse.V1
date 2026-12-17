package com.vulnverse.service;

import com.vulnverse.entity.Dependance;
import com.vulnverse.entity.Projet;
import com.vulnverse.security.Identite;
import com.vulnverse.repository.DependanceRepository;
import com.vulnverse.repository.ProjetRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;

@Service
@Transactional(readOnly = true)
public class GestionDependances {
    private final DependanceRepository dependances;
    private final ProjetRepository projets;

    public GestionDependances(DependanceRepository dependances, ProjetRepository projets) {
        this.dependances = dependances;
        this.projets = projets;
    }

    private Projet obtenirProjet(long id) {
        return projets.findByIdAndUtilisateur_Id(id, Identite.id()).orElseThrow(() ->
                new NoSuchElementException("Projet introuvable pour l’identifiant " + id + "."));
    }

    public List<Dependance> lister(long projetId) {
        obtenirProjet(projetId);
        return dependances.findByProjet_IdOrderByIdAsc(projetId);
    }

    public Dependance obtenir(long id) {
        return dependances.findByIdAndProjet_Utilisateur_Id(id, Identite.id()).orElseThrow(() ->
                new NoSuchElementException("Dépendance introuvable pour l’identifiant " + id + "."));
    }

    @Transactional
    public Dependance ajouter(long projetId, String groupId, String artifactId, String version) {
        Projet projet = obtenirProjet(projetId);
        return dependances.save(projet.ajouterDependance(groupId, artifactId, version));
    }

    @Transactional
    public Dependance modifier(long id, String groupId, String artifactId, String version) {
        Dependance dependance = obtenir(id);
        dependance.setGroupId(groupId);
        dependance.setArtifactId(artifactId);
        dependance.setVersion(version);
        return dependance;
    }

    @Transactional
    public boolean supprimer(long id) {
        dependances.delete(obtenir(id));
        return true;
    }
}
