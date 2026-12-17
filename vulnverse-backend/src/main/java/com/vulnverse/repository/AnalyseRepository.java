package com.vulnverse.repository;

import com.vulnverse.entity.AnalyseArchivee;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AnalyseRepository extends JpaRepository<AnalyseArchivee, Long> {
    Optional<AnalyseArchivee> findByIdAndProjet_Utilisateur_Id(long id, long utilisateur);
    Optional<AnalyseArchivee> findByProjet_IdAndProjet_Utilisateur_IdAndExecution(long projet, long utilisateur, String execution);
    List<AnalyseArchivee> findByProjet_IdAndProjet_Utilisateur_IdOrderByDateDescIdDesc(long projet, long utilisateur);
    Optional<AnalyseArchivee> findFirstByProjet_IdAndProjet_Utilisateur_IdOrderByDateDescIdDesc(long projet, long utilisateur);
    Optional<AnalyseArchivee> findFirstByProjet_IdAndProjet_Utilisateur_IdAndConfigurationOrderByDateDescIdDesc(
            long projet, long utilisateur, String configuration);
}
