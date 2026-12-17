-- À appliquer une seule fois après l'étape 9. Les anciens projets gardent un propriétaire NULL.
CREATE TABLE IF NOT EXISTS UTILISATEUR (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    mot_de_passe_hash VARCHAR(255) NOT NULL,
    CONSTRAINT uk_utilisateur_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE PROJET
    ADD COLUMN utilisateur_id BIGINT NULL,
    ADD CONSTRAINT fk_projet_utilisateur FOREIGN KEY (utilisateur_id)
        REFERENCES UTILISATEUR(id) ON DELETE RESTRICT;
