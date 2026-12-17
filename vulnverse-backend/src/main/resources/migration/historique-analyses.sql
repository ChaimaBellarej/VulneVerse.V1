-- Migration additive après etape13-utilisateur.sql. Aucune reprise de données temporaires.
CREATE TABLE ANALYSE_PROJET (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    projet_id BIGINT NOT NULL,
    execution_id VARCHAR(36) NOT NULL,
    date_analyse TIMESTAMP(6) NOT NULL,
    nom_projet LONGTEXT NOT NULL,
    configuration_hash VARCHAR(64) NOT NULL,
    avec_corrections BOOLEAN NOT NULL,
    etat VARCHAR(16) NOT NULL,
    nb_dependances INT NOT NULL,
    nb_analysees INT NOT NULL,
    nb_echecs INT NOT NULL,
    nb_avis INT NOT NULL,
    nb_signalees INT NOT NULL,
    UNIQUE KEY uk_analyse_execution (projet_id, execution_id),
    KEY ix_analyse_date (projet_id, date_analyse, id),
    KEY ix_analyse_configuration (projet_id, configuration_hash, date_analyse, id),
    CONSTRAINT fk_analyse_projet FOREIGN KEY (projet_id) REFERENCES PROJET(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE ANALYSE_DEPENDANCE (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    analyse_id BIGINT NOT NULL,
    dependance_origine_id BIGINT,
    group_id VARCHAR(255) NOT NULL,
    artifact_id VARCHAR(255) NOT NULL,
    version VARCHAR(255) NOT NULL,
    nb_avis INT,
    message_osv LONGTEXT,
    erreur LONGTEXT,
    erreur_corrections LONGTEXT,
    corrections JSON,
    CONSTRAINT fk_ligne_analyse FOREIGN KEY (analyse_id) REFERENCES ANALYSE_PROJET(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE ANALYSE_AVIS (
    ligne_id BIGINT NOT NULL,
    position_avis INT NOT NULL,
    identifiant LONGTEXT NOT NULL,
    resume LONGTEXT,
    details LONGTEXT,
    reference_url LONGTEXT,
    gravite LONGTEXT,
    PRIMARY KEY (ligne_id, position_avis),
    CONSTRAINT fk_avis_ligne FOREIGN KEY (ligne_id) REFERENCES ANALYSE_DEPENDANCE(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
