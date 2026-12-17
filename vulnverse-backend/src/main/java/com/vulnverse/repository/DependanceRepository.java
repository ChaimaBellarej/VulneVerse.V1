package com.vulnverse.repository;

import com.vulnverse.entity.Dependance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DependanceRepository extends JpaRepository<Dependance, Long> {
    Optional<Dependance> findByIdAndProjet_Utilisateur_Id(long id, long utilisateurId);

    List<Dependance> findByProjet_IdOrderByIdAsc(long projetId);
}
