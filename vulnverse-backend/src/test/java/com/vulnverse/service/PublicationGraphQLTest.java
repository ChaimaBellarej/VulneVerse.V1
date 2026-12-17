package com.vulnverse.service;

import com.vulnverse.client.MavenCentralClient;
import com.vulnverse.client.OsvClient;
import com.vulnverse.entity.Projet;
import com.vulnverse.entity.Dependance;
import com.vulnverse.entity.Vulnerabilite;
import com.vulnverse.repository.ProjetRepository;
import com.vulnverse.web.VulnVerseGraphQLController;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.graphql.GraphQlTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.graphql.test.tester.GraphQlTester;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import java.io.IOException;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@GraphQlTest(VulnVerseGraphQLController.class)
@Import({AnalyseService.class, AnalyseProjetService.class})
class PublicationGraphQLTest {
    @Autowired GraphQlTester graphql;
    @MockitoBean GestionProjets projets;
    @MockitoBean GestionDependances dependances;
    @MockitoBean OsvClient osv;
    @MockitoBean MavenCentralClient central;
    @MockitoBean ProjetRepository repository;
    @MockitoBean HistoriqueAnalyses historique;

    @org.junit.jupiter.api.BeforeEach
    void identifier() {
        when(historique.enregistrer(anyString(), any(), anyBoolean(), any())).thenAnswer(i -> i.getArgument(3));
        var compte = User.withUsername("1").password("").authorities(List.of()).build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(compte, null, List.of()));
    }

    @org.junit.jupiter.api.AfterEach
    void terminer() {
        SecurityContextHolder.clearContext();
    }

    private Projet preparerProjet() {
        var projet = spy(new Projet("Cours", null));
        when(projet.getId()).thenReturn(7L);
        when(repository.chargerPourAnalyse(7, 1)).thenReturn(Optional.of(projet));
        return projet;
    }

    @Test
    void analyseProjetVide() {
        preparerProjet();
        graphql.document("""
                { analyserProjet(projetId:7, avecCorrections:true) { projetId nomProjet nombreDependances
                  nombreAnalysees nombreEchecs nombreVulnerabilitesTotal resultats { erreur } } }
                """).execute().path("analyserProjet").matchesJsonStrictly("""
                {"projetId":"7","nomProjet":"Cours","nombreDependances":0,"nombreAnalysees":0,
                 "nombreEchecs":0,"nombreVulnerabilitesTotal":0,"resultats":[]}
                """);
        verifyNoInteractions(osv, central);
    }

    @Test
    void unePanneOsvNeMasquePasLesAutresAnalyses() throws Exception {
        var projet = preparerProjet();
        for (String artefact : List.of("echec", "zero", "deux", "un")) {
            projet.ajouterDependance("g", artefact, "1");
        }
        when(osv.rechercher(any())).thenAnswer(invocation -> {
            Dependance d = invocation.getArgument(0);
            return switch (d.getArtifactId()) {
                case "echec" -> throw new IOException("détail privé");
                case "zero" -> List.of();
                case "deux" -> List.of(new Vulnerabilite(), new Vulnerabilite());
                default -> List.of(new Vulnerabilite());
            };
        });
        var resultat = graphql.document("""
                {analyserProjet(projetId:7){nombreDependances nombreAnalysees nombreEchecs nombreVulnerabilitesTotal
                  resultats {dependance{artifactId} analyse{nombreVulnerabilites} corrections{message} erreur}}}
                """).execute();
        resultat.path("analyserProjet.nombreDependances").entity(Integer.class).isEqualTo(4)
                .path("analyserProjet.nombreAnalysees").entity(Integer.class).isEqualTo(3)
                .path("analyserProjet.nombreEchecs").entity(Integer.class).isEqualTo(1)
                .path("analyserProjet.nombreVulnerabilitesTotal").entity(Integer.class).isEqualTo(3)
                .path("analyserProjet.resultats[0].analyse").valueIsNull()
                .path("analyserProjet.resultats[0].erreur").entity(String.class).satisfies(s -> assertTrue(s.contains("OSV.dev")))
                .path("analyserProjet.resultats[1].analyse.nombreVulnerabilites").entity(Integer.class).isEqualTo(0)
                .path("analyserProjet.resultats[1].erreur").valueIsNull()
                .path("analyserProjet.resultats[2].corrections").valueIsNull();
        verifyNoInteractions(central);
    }

    @Test
    void correctionsDuProjetAvecPannePartielleDeCentral() throws Exception {
        var projet = preparerProjet();
        projet.ajouterDependance("g", "a", "1");
        projet.ajouterDependance("g", "b", "1");
        when(osv.rechercher(any())).thenReturn(List.of());
        when(central.rechercherVersions("g","a")).thenThrow(new IOException("détail privé"));
        when(central.rechercherVersions("g","b")).thenReturn(new MavenCentralClient.PageVersions(List.of("2"), false));
        graphql.document("""
                {analyserProjet(projetId:7,avecCorrections:true){nombreAnalysees nombreEchecs resultats{
                  analyse{nombreVulnerabilites} corrections{suggestions{versionCandidate}} erreur erreurCorrections}}}
                """).execute().path("analyserProjet.nombreAnalysees").entity(Integer.class).isEqualTo(2)
                .path("analyserProjet.nombreEchecs").entity(Integer.class).isEqualTo(0)
                .path("analyserProjet.resultats[0].analyse.nombreVulnerabilites").entity(Integer.class).isEqualTo(0)
                .path("analyserProjet.resultats[0].corrections").valueIsNull()
                .path("analyserProjet.resultats[0].erreur").valueIsNull()
                .path("analyserProjet.resultats[0].erreurCorrections").entity(String.class)
                .satisfies(s -> assertTrue(s.contains("Maven Central")))
                .path("analyserProjet.resultats[1].corrections.suggestions[0].versionCandidate").entity(String.class).isEqualTo("2");
        verify(osv, times(3)).rechercher(any());
    }

    @Test
    void analyseProjetIdInvalide() {
        erreur(graphql.document("{analyserProjet(projetId:\"abc\"){nomProjet}}").execute(), "BAD_REQUEST", "entier");
        verifyNoInteractions(repository, osv, central);
    }

    @Test
    void analyseProjetAbsent() {
        erreur(graphql.document("{analyserProjet(projetId:99){nomProjet}}").execute(), "NOT_FOUND", "introuvable");
        verifyNoInteractions(osv, central);
    }

    @Test
    void resoutLesCinqOperationsProjet() {
        var projet = mock(Projet.class);
        when(projet.getId()).thenReturn(27L);
        when(projet.getNom()).thenReturn("Cours");
        when(projets.creer("Cours", null)).thenReturn(projet);
        when(projets.listerTous()).thenReturn(List.of(projet));
        when(projets.obtenirParId(27)).thenReturn(Optional.of(projet));
        when(projets.modifier(27, "Suite", null)).thenReturn(Optional.of(projet));
        when(projets.supprimer(27)).thenReturn(true);
        graphql.document("mutation { creerProjet(nom: \" Cours \") { id } }").execute()
                .path("creerProjet.id").entity(String.class).isEqualTo("27");
        graphql.document("{ listerProjets { nom } obtenirProjet(id: 27) { nom } }").execute()
                .path("listerProjets[0].nom").entity(String.class).isEqualTo("Cours")
                .path("obtenirProjet.nom").entity(String.class).isEqualTo("Cours");
        graphql.document("mutation { modifierProjet(id: \"27\", nom: \"Suite\") { id } supprimerProjet(id: 27) }")
                .execute().path("modifierProjet.id").entity(String.class).isEqualTo("27")
                .path("supprimerProjet").entity(Boolean.class).isEqualTo(true);
    }

    @Test
    void resoutLesDeuxQueriesMaven() throws Exception {
        when(osv.rechercher(any())).thenReturn(List.of());
        when(central.rechercherVersions("g","a")).thenReturn(new MavenCentralClient.PageVersions(List.of("2"), false));
        graphql.document("""
                { analyserDependance(groupId:"g", artifactId:"a", version:"1") { nombreVulnerabilites dependance { id } }
                  rechercherCorrections(groupId:"g", artifactId:"a", version:"1") { suggestions { versionCandidate } } }
                """).execute().path("analyserDependance.nombreVulnerabilites").entity(Integer.class).isEqualTo(0)
                .path("analyserDependance.dependance.id").valueIsNull()
                .path("rechercherCorrections.suggestions[0].versionCandidate").entity(String.class).isEqualTo("2");
    }

    @ParameterizedTest
    @ValueSource(strings = {"abc", "0", "-1", "9223372036854775808"})
    void idInvalide(String id) {
        var reponse = graphql.document("query($id: ID!) { obtenirProjet(id: $id) { id } }")
                .variable("id", id).execute();
        erreur(reponse, "BAD_REQUEST", "entier");
        verifyNoInteractions(projets);
    }

    @Test
    void projetAbsent() {
        erreur(graphql.document("{ obtenirProjet(id: 2) { id } }").execute(), "NOT_FOUND", "introuvable");
    }

    @Test
    void panneMysql() {
        when(projets.listerTous()).thenThrow(new DataAccessResourceFailureException("détail privé"));
        erreur(graphql.document("{ listerProjets { id } }").execute(), "INTERNAL_ERROR", "accéder aux projets");
    }

    @Test
    void panneMysqlDependances() {
        when(dependances.lister(1)).thenThrow(new DataAccessResourceFailureException("détail privé"));
        erreur(graphql.document("{listerDependancesProjet(projetId:1){id}}").execute(), "INTERNAL_ERROR", "dépendances");
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "mutation{ajouterDependance(projetId:1,groupId:\" \",artifactId:\"a\",version:\"1\"){id}}",
            "mutation{modifierDependance(id:1,groupId:\"g\",artifactId:\"\",version:\"1\"){id}}",
            "mutation{ajouterDependance(projetId:1,groupId:\"g\",artifactId:\"a\",version:\" \"){id}}",
            "{obtenirDependance(id:\"abc\"){id}}"
    })
    void entreeDependanceInvalide(String operation) {
        erreur(graphql.document(operation).execute(), "BAD_REQUEST", "");
        verifyNoInteractions(dependances);
    }

    @Test
    void panneOsv() throws Exception {
        when(osv.rechercher(any())).thenThrow(new IOException("détail privé"));
        erreur(graphql.document("{ analyserDependance(groupId:\"g\",artifactId:\"a\",version:\"1\"){ analyseEffectuee } }")
                .execute(), "INTERNAL_ERROR", "OSV.dev");
    }

    @Test
    void panneCentral() throws Exception {
        when(osv.rechercher(any())).thenReturn(List.of());
        when(central.rechercherVersions(any(),any())).thenThrow(new IOException("détail privé"));
        erreur(graphql.document("{ rechercherCorrections(groupId:\"g\",artifactId:\"a\",version:\"1\"){ message } }")
                .execute(), "INTERNAL_ERROR", "Maven Central");
    }

    private void erreur(GraphQlTester.Response reponse, String type, String texte) {
        reponse.errors().satisfy(erreurs -> {
            assertEquals(1, erreurs.size());
            var erreur = erreurs.getFirst();
            assertEquals(type, erreur.getErrorType().toString());
            assertTrue(erreur.getMessage().contains(texte));
            assertFalse(erreur.getMessage().contains("détail privé"));
        });
    }
}
