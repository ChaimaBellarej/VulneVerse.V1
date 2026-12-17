package com.vulnverse.service;

import com.vulnverse.entity.Projet;
import com.vulnverse.repository.ProjetRepository;
import com.vulnverse.repository.UtilisateurRepository;
import com.vulnverse.security.Identite;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class GestionProjets {
    private final ProjetRepository repository;

    private final UtilisateurRepository comptes;

    public GestionProjets(ProjetRepository repository, UtilisateurRepository comptes) {
        this.comptes = comptes;
        this.repository = repository;
    }

    @Transactional
    public Projet creer(String nom, String description) {
        var projet = new Projet(nom, description);
        projet.setUtilisateur(comptes.getReferenceById(Identite.id()));
        return repository.save(projet);
    }

    public Optional<Projet> obtenirParId(long id) {
        return repository.findByIdAndUtilisateur_Id(id, Identite.id());
    }

    public List<Projet> listerTous() {
        return repository.findByUtilisateur_IdOrderByIdAsc(Identite.id());
    }

    @Transactional
    public Optional<Projet> modifier(long id, String nom, String description) {
        var projet = repository.findByIdAndUtilisateur_Id(id, Identite.id());
        projet.ifPresent(p -> p.modifier(nom, description));
        return projet;
    }

    @Transactional
    public boolean supprimer(long id) {
        var entite = repository.findByIdAndUtilisateur_Id(id, Identite.id());
        if (entite.isEmpty()) {
            return false;
        }
        repository.delete(entite.get());
        return true;
    }
}
