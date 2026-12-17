package com.vulnverse.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import org.hibernate.annotations.Generated;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Entity
@Table(name = "PROJET")
public class Projet {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nom", nullable = false, columnDefinition = "LONGTEXT")
    private String nom;

    @Column(name = "description", columnDefinition = "LONGTEXT")
    private String description;

    @Generated
    @Column(name = "date_creation", columnDefinition = "TIMESTAMP(6)", insertable = false, updatable = false, nullable = false)
    private Instant dateCreation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "utilisateur_id")
    private Utilisateur utilisateur;

    @OneToMany(mappedBy = "projet", cascade = CascadeType.PERSIST)
    private List<Dependance> dependances = new ArrayList<>();

    protected Projet() {
    }

    public Projet(String nom, String description) {
        modifier(nom, description);
    }

    public void modifier(String nom, String description) {
        this.nom = nom;
        this.description = description;
    }

    public Long getId() {
        return id;
    }

    public Utilisateur getUtilisateur() {
        return utilisateur;
    }

    public void setUtilisateur(Utilisateur utilisateur) {
        this.utilisateur = utilisateur;
    }

    public Dependance ajouterDependance(String groupId, String artifactId, String version) {
        var dependance = new Dependance(groupId, artifactId, version, this);
        dependances.add(dependance);
        return dependance;
    }

    public List<Dependance> getDependances() {
        return Collections.unmodifiableList(dependances);
    }

    public String getNom() {
        return nom;
    }

    public String getDescription() {
        return description;
    }

    public String getDateCreation() {
        return dateCreation == null ? null : dateCreation.toString();
    }
}
