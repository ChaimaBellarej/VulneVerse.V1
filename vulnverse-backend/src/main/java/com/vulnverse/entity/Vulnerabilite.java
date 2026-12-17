package com.vulnverse.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class Vulnerabilite {
    @Column(name = "identifiant", columnDefinition = "LONGTEXT", nullable = false)
    private String id;
    @Column(name = "resume", columnDefinition = "LONGTEXT")
    private String resume;
    @Column(name = "details", columnDefinition = "LONGTEXT")
    private String details;
    @Column(name = "reference_url", columnDefinition = "LONGTEXT")
    private String referenceUrl;
    @Column(name = "gravite", columnDefinition = "LONGTEXT")
    private String gravite;

    public Vulnerabilite() {
    }

    public Vulnerabilite(String id, String resume, String details, String referenceUrl, String gravite) {
        this.id = id;
        this.resume = resume;
        this.details = details;
        this.referenceUrl = referenceUrl;
        this.gravite = gravite;
    }

    public String getId() {
        return id;
    }

    public String getResume() {
        return resume;
    }

    public String getDetails() {
        return details;
    }

    public String getReferenceUrl() {
        return referenceUrl;
    }

    public String getGravite() {
        return gravite;
    }
}
