package com.vulnverse.repository;

import com.vulnverse.entity.Projet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.List;

public interface ProjetRepository extends JpaRepository<Projet, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Projet p where p.id = :id and p.utilisateur.id = :utilisateur")
    Optional<Projet> verrouillerPourSauvegarde(long id, long utilisateur);

    Optional<Projet> findByIdAndUtilisateur_Id(long id, long utilisateurId);

    List<Projet> findByUtilisateur_IdOrderByIdAsc(long utilisateurId);

    @Transactional(readOnly = true)
    @Query("select p from Projet p left join fetch p.dependances d where p.id = :id and p.utilisateur.id = :proprietaire order by d.id")
    Optional<Projet> chargerPourAnalyse(long id, long proprietaire);
}
