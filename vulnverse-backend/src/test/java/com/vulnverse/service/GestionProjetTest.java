package com.vulnverse.service;

import com.vulnverse.VulnVerseApplication;
import com.vulnverse.client.OsvClient;
import com.vulnverse.client.MavenCentralClient;
import com.vulnverse.entity.Dependance;
import com.vulnverse.entity.Vulnerabilite;
import com.vulnverse.entity.Projet;
import com.vulnverse.entity.Utilisateur;
import com.vulnverse.repository.ProjetRepository;
import com.vulnverse.repository.UtilisateurRepository;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import jakarta.persistence.Persistence;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.junit.jupiter.api.AfterEach;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.graphql.ExecutionGraphQlService;
import org.springframework.graphql.test.tester.ExecutionGraphQlServiceTester;
import org.springframework.graphql.test.tester.GraphQlTester;
import com.vulnverse.web.VulnVerseGraphQLController;
import java.sql.DriverManager;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import java.util.Map;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import java.util.NoSuchElementException;
import java.util.UUID;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Instant;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@EnabledIfEnvironmentVariable(named = "VULNVERSE_TEST_MYSQL_PORT", matches = "[0-9]+")
class GestionProjetTest {
    private final String schema = "vulnverse_test_" + UUID.randomUUID().toString().replace("-", "");
    private final String serveur = "jdbc:mysql://127.0.0.1:" + System.getenv("VULNVERSE_TEST_MYSQL_PORT") + "/";
    private final String utilisateur = System.getenv("VULNVERSE_TEST_MYSQL_USER");
    private final String secret = System.getenv("VULNVERSE_TEST_MYSQL_PASSWORD");
    private String url;
    private VulnVerseGraphQLController service;

    private ConfigurableApplicationContext contexte;

    private VulnVerseGraphQLController ouvrirService(String urlJdbc) {
        return ouvrirService(urlJdbc, "never");
    }

    private VulnVerseGraphQLController ouvrirService(String urlJdbc, String initSql) {
        contexte = new SpringApplicationBuilder(VulnVerseApplication.class)
                .web(WebApplicationType.NONE)
                .run("--spring.datasource.url=" + urlJdbc, "--spring.datasource.username=" + utilisateur,
                        "--spring.datasource.password=" + secret, "--spring.sql.init.mode=" + initSql);
        return contexte.getBean(VulnVerseGraphQLController.class);
    }

    @AfterEach
    void fermer() throws Exception {
        SecurityContextHolder.clearContext();
        if (contexte != null) {
            contexte.close();
        }
        executer("DROP DATABASE IF EXISTS " + schema);
    }

    private void executer(String ddl) throws Exception {
        try (var connexion = DriverManager.getConnection(serveur, utilisateur, secret);
             var instruction = connexion.createStatement()) {
            instruction.executeUpdate(ddl);
        }
    }

    @BeforeEach
    void ouvrir() throws Exception {
        executer("CREATE DATABASE " + schema);
        url = serveur + schema + "?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true";
        service = ouvrirService(url, "always");
        var encodeur = contexte.getBean(BCryptPasswordEncoder.class);
        proprietaire = contexte.getBean(UtilisateurRepository.class).save(new Utilisateur("Test", EMAIL_TEST,
                encodeur.encode(secretCompte)));
        identifier(proprietaire);
    }

    private static final String EMAIL_TEST = "proprietaire@example.test";
    private final String secretCompte = UUID.randomUUID().toString();
    private Utilisateur proprietaire;

    private void identifier(Utilisateur utilisateur) {
        var compte = User.withUsername(utilisateur.getId().toString()).password("").authorities(List.of()).build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(compte, null, List.of()));
    }

    // Hash bcrypt de démonstration, utilisé uniquement sur l'instance MySQL de test.
    private static final String HASH_TEST = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

    @Test
    void enregistreEtRechercheUnUtilisateurParEmailUnique() {
        var utilisateurs = contexte.getBean(UtilisateurRepository.class);
        assertFalse(utilisateurs.existsByEmail("alice@example.test"));
        var alice = utilisateurs.saveAndFlush(new Utilisateur("Alice", "alice@example.test", HASH_TEST));
        assertNotNull(alice.getId());
        var relu = utilisateurs.findByEmail("alice@example.test").orElseThrow();
        assertEquals(alice.getId(), relu.getId());
        assertEquals("Alice", relu.getNom());
        assertTrue(utilisateurs.existsByEmail(relu.getEmail()));
        assertThrows(DataIntegrityViolationException.class, () -> utilisateurs.saveAndFlush(
                new Utilisateur("Autre", relu.getEmail(), HASH_TEST)));
    }

    @Test
    void conserveLesProjetsDeChaqueProprietaireEtLeursDependances() {
        var utilisateurs = contexte.getBean(UtilisateurRepository.class);
        var projets = contexte.getBean(ProjetRepository.class);
        var alice = utilisateurs.save(new Utilisateur("Alice", "alice@example.test", HASH_TEST));
        var bob = utilisateurs.save(new Utilisateur("Bob", "bob@example.test", HASH_TEST));
        var premier = new Projet("Premier", null);
        premier.setUtilisateur(alice);
        premier.ajouterDependance("g", "lib", "1");
        var second = new Projet("Second", null);
        second.setUtilisateur(alice);
        var autre = new Projet("Autre", null);
        autre.setUtilisateur(bob);
        projets.saveAllAndFlush(List.of(premier, second, autre));

        contexte.close();
        service = ouvrirService(url);
        var apres = contexte.getBean(ProjetRepository.class);
        assertEquals(List.of(premier.getId(), second.getId()), apres.findByUtilisateur_IdOrderByIdAsc(alice.getId())
                .stream().map(Projet::getId).toList());
        assertEquals(List.of(autre.getId()), apres.findByUtilisateur_IdOrderByIdAsc(bob.getId())
                .stream().map(Projet::getId).toList());
        var relu = apres.findById(premier.getId()).orElseThrow();
        assertEquals(alice.getId(), relu.getUtilisateur().getId());
        identifier(alice);
        assertEquals("lib", service.listerDependancesProjet(premier.getId().toString()).getFirst().getArtifactId());
        var comptesRelus = contexte.getBean(UtilisateurRepository.class);
        assertThrows(DataIntegrityViolationException.class, () -> comptesRelus.deleteById(alice.getId()));
        assertTrue(apres.existsById(premier.getId()));
    }

    @Test
    void migrationPreserveUnProjetExistantEtSaDependance() throws Exception {
        String ancienSchema = schema + "_ancien";
        executer("CREATE DATABASE " + ancienSchema);
        try (var connexion = DriverManager.getConnection(serveur + ancienSchema, utilisateur, secret);
             var sql = connexion.createStatement()) {
            ScriptUtils.executeSqlScript(connexion, new ClassPathResource("schema.sql"));
            ScriptUtils.executeSqlScript(connexion, new ClassPathResource("migration/dependances.sql"));
            sql.executeUpdate("INSERT INTO PROJET(id, nom, description) VALUES (42, 'Cours', 'Existant')");
            sql.executeUpdate("INSERT INTO DEPENDANCE(id, projet_id, group_id, artifact_id, version) "
                    + "VALUES (15, 42, 'org.exemple', 'lib', '1')");
            ScriptUtils.executeSqlScript(connexion, new ClassPathResource("migration/utilisateurs.sql"));
            ScriptUtils.executeSqlScript(connexion, new ClassPathResource("migration/historique-analyses.sql"));
            try (var lignes = sql.executeQuery("SELECT p.nom, p.description, p.utilisateur_id, d.artifact_id "
                    + "FROM PROJET p JOIN DEPENDANCE d ON d.projet_id=p.id WHERE p.id=42 AND d.id=15")) {
                assertTrue(lignes.next());
                assertEquals("Cours", lignes.getString("nom"));
                assertEquals("Existant", lignes.getString("description"));
                assertNull(lignes.getObject("utilisateur_id"));
                assertEquals("lib", lignes.getString("artifact_id"));
            }
        } finally {
            executer("DROP DATABASE " + ancienSchema);
        }
    }

    private AnalyseProjetService moteur(OsvClient osv, MavenCentralClient central) {
        return new AnalyseProjetService(contexte.getBean(ProjetRepository.class), new AnalyseService(osv, central),
                contexte.getBean(HistoriqueAnalyses.class));
    }

    @Test
    void historiqueSnapshotsEtIndicateurs() throws Exception {
        var projet = service.creerProjet("Historique", null);
        String id = projet.getId().toString();
        var dep = service.ajouterDependance(id, "g", "lib", "1");
        var historique = contexte.getBean(HistoriqueAnalyses.class);
        assertNull(historique.tableau().nombreAvisObserves());
        var osv = mock(OsvClient.class);
        var central = mock(MavenCentralClient.class);
        var avis = new Vulnerabilite("TEST-123", "Résumé", "Détails", "https://example.test/avis", null);
        when(osv.rechercher(any())).thenReturn(List.of(avis));
        when(central.rechercherVersions("g", "lib")).thenReturn(new MavenCentralClient.PageVersions(List.of("2"), false));
        var moteur = moteur(osv, central);
        var debut = Instant.now().minusSeconds(1);
        String cle = UUID.randomUUID().toString();
        moteur.analyserProjet(projet.getId(), true, cle);
        var replay = moteur.analyserProjet(projet.getId(), true, cle);
        assertEquals("2", replay.resultats().getFirst().corrections().getSuggestions().getFirst().getVersionCandidate());
        verify(osv, times(2)).rechercher(any()); // actuelle + candidate, une seule fois
        assertEquals(1, historique.historique(projet.getId()).size());
        var premiere = historique.derniere(projet.getId());
        assertTrue(premiere.avecCorrections());
        assertEquals("REUSSIE", premiere.etat());
        assertTrue(Instant.parse(premiere.dateAnalyse()).isAfter(debut));
        assertFalse(Instant.parse(premiere.dateAnalyse()).isAfter(Instant.now().plusSeconds(1)));

        moteur.analyserProjet(projet.getId(), false, null);
        assertEquals(2, historique.historique(projet.getId()).size());
        assertEquals(1, historique.tableau().nombreAvisObserves());
        assertEquals(1, historique.tableau().dependancesSignalees());
        service.modifierDependance(dep.getId().toString(), "g", "lib", "2");
        assertFalse(historique.derniere(projet.getId()).applicable());
        assertNull(historique.tableau().nombreAvisObserves());
        assertEquals(1, historique.tableau().dependancesNonEvaluees());
        moteur.analyserProjet(projet.getId(), false, null);
        service.modifierDependance(dep.getId().toString(), "g", "lib", "1");
        var etat = historique.tableau().projets().getFirst();
        assertFalse(etat.derniere().applicable());
        assertTrue(etat.actuelle().applicable());
        service.supprimerDependance(dep.getId().toString());
        var ligne = historique.bilan(premiere.id()).resultats().getFirst();
        assertEquals(dep.getId(), ligne.dependance().getId());
        assertEquals("1", ligne.dependance().getVersion());
        var archive = ligne.analyse().getVulnerabilites().getFirst();
        assertEquals("TEST-123", archive.getId());
        assertEquals("Résumé", archive.getResume());
        assertEquals("Détails", archive.getDetails());
        assertEquals("https://example.test/avis", archive.getReferenceUrl());
        assertNull(archive.getGravite());
    }

    @Test
    void contratGraphQlAnalyseEtRelitLaMemeExecution() {
        var p = service.creerProjet("Projet vide", null);
        var graph = graphe();
        var cle = UUID.randomUUID().toString();
        var operation = "query($id:ID!,$cle:ID!){analyserProjet(projetId:$id,cleExecution:$cle){analyseId dateAnalyse}}";
        var resultat = graph.document(operation).variable("id", p.getId().toString()).variable("cle", cle).execute();
        var id = resultat.path("analyserProjet.analyseId").entity(String.class).get();
        var date = resultat.path("analyserProjet.dateAnalyse").entity(String.class).get();
        graph.document(operation).variable("id", p.getId().toString()).variable("cle", cle).execute()
                .path("analyserProjet.analyseId").entity(String.class).isEqualTo(id)
                .path("analyserProjet.dateAnalyse").entity(String.class).isEqualTo(date);
        graph.document("{tableauAnalyses{projets{derniere{id} actuelle{bilan{analyseId dateAnalyse}}}}}").execute()
                .path("tableauAnalyses.projets[0].derniere.id").entity(String.class).isEqualTo(id)
                .path("tableauAnalyses.projets[0].actuelle.bilan.dateAnalyse").entity(String.class).isEqualTo(date);
        graph.document("query($id:ID!){historiqueAnalyses(projetId:$id){id}}").variable("id", p.getId().toString()).execute()
                .path("historiqueAnalyses[*].id").entityList(String.class).containsExactly(id);
    }

    @Test
    void deuxRetriesConcurrentsPartagentUneSeuleArchive() throws Exception {
        var projet = service.creerProjet("Concurrence", null);
        service.ajouterDependance(projet.getId().toString(), "g", "a", "1");
        var rendezVous = new java.util.concurrent.CyclicBarrier(2);
        var osv = mock(OsvClient.class);
        when(osv.rechercher(any())).thenAnswer(i -> {
            rendezVous.await(10, java.util.concurrent.TimeUnit.SECONDS);
            return List.of();
        });
        var moteur = moteur(osv, mock(MavenCentralClient.class));
        String cle = UUID.randomUUID().toString();
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<Long> lancer = () -> {
                identifier(proprietaire);
                try {
                    return moteur.analyserProjet(projet.getId(), false, cle).analyseId();
                } finally {
                    SecurityContextHolder.clearContext();
                }
            };
            var premier = pool.submit(lancer);
            var second = pool.submit(lancer);
            assertEquals(premier.get(20, java.util.concurrent.TimeUnit.SECONDS),
                    second.get(20, java.util.concurrent.TimeUnit.SECONDS));
        }
        assertEquals(1, service.historiqueAnalyses(projet.getId().toString()).size());
    }

    @Test
    void projetSupprimePendantLaConsultation() throws Exception {
        var projet = service.creerProjet("Annulé", null);
        String id = projet.getId().toString();
        service.ajouterDependance(id, "g", "a", "1");
        var osv = mock(OsvClient.class);
        when(osv.rechercher(any())).thenAnswer(i -> {
            service.supprimerProjet(id);
            return List.of();
        });
        var moteur = moteur(osv, mock(MavenCentralClient.class));
        assertThrows(NoSuchElementException.class, () -> moteur.analyserProjet(projet.getId(), false, null));
        assertEquals(0, contexte.getBean(JdbcTemplate.class).queryForObject("SELECT COUNT(*) FROM ANALYSE_PROJET", Integer.class));
    }

    @Test
    void panneOsvEtResultatPartielPersistes() throws Exception {
        var p = service.creerProjet("OSV", null);
        var id = p.getId().toString();
        service.ajouterDependance(id, "g", "a", "1");
        service.ajouterDependance(id, "g", "b", "1");
        var osv = mock(OsvClient.class);
        when(osv.rechercher(any())).thenReturn(List.of(new Vulnerabilite("TEST", null, null, null, "HIGH")))
                .thenThrow(new java.io.IOException("indisponible"));
        var moteur = moteur(osv, mock(MavenCentralClient.class));
        moteur.analyserProjet(p.getId(), false, null);
        var h = contexte.getBean(HistoriqueAnalyses.class);
        var partiel = h.derniere(p.getId());
        assertEquals("PARTIELLE", partiel.etat());
        assertEquals(2, partiel.nombreDependances());
        assertEquals(1, partiel.nombreAnalysees());
        assertEquals(1, partiel.nombreEchecs());
        assertEquals(1, partiel.nombreVulnerabilitesTotal());
        var erreur = h.bilan(partiel.id()).resultats().getLast();
        assertNull(erreur.analyse());
        assertNotNull(erreur.erreur());
        moteur.analyserProjet(p.getId(), false, null);
        assertEquals("ECHOUEE", h.derniere(p.getId()).etat());
        assertNull(h.tableau().nombreAvisObserves());
        assertEquals(2, h.tableau().dependancesNonEvaluees());
    }

    @Test
    void echecSauvegardeAnnuleToutLeBilan() throws Exception {
        var projet = service.creerProjet("Rollback", null);
        service.ajouterDependance(projet.getId().toString(), "g", "a", "1");
        var osv = mock(OsvClient.class);
        when(osv.rechercher(any())).thenReturn(List.of(new Vulnerabilite(null, "avis invalide", null, null, null)));
        var moteur = moteur(osv, mock(MavenCentralClient.class));
        assertThrows(DataAccessException.class, () -> moteur.analyserProjet(projet.getId(), false, null));
        var jdbc = contexte.getBean(JdbcTemplate.class);
        for (String table : List.of("ANALYSE_PROJET", "ANALYSE_DEPENDANCE", "ANALYSE_AVIS")) {
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class));
        }
    }

    @Test
    void relectureHttpApresDeconnexionEtIsolation() throws Exception {
        var projet = service.creerProjet("Privé", null);
        service.ajouterDependance(projet.getId().toString(), "g", "a", "1");
        var osv = mock(OsvClient.class);
        when(osv.rechercher(any())).thenReturn(List.of(new Vulnerabilite("AVIS-TEST", null, null, null, null)));
        moteur(osv, mock(MavenCentralClient.class)).analyserProjet(projet.getId(), false, null);
        var id = service.derniereAnalyse(projet.getId().toString()).id();
        String detail = "{obtenirAnalyse(id:" + id + "){bilan{resultats{analyse{vulnerabilites{id}}}}}}";
        var client = demarrerHttp();
        client.renouveler();
        client.connecter(EMAIL_TEST, secretCompte);
        client.renouveler();
        assertTrue(client.graphql("mutation{deconnecter}").at("/data/deconnecter").asBoolean());
        client.renouveler();
        client.verifierErreur(detail, "UNAUTHORIZED");
        client.connecter(EMAIL_TEST, secretCompte);
        client.renouveler();
        assertEquals("AVIS-TEST", client.graphql(detail)
                .at("/data/obtenirAnalyse/bilan/resultats/0/analyse/vulnerabilites/0/id").asText());
        client.graphql("mutation{deconnecter}");
        client.renouveler();
        String email = "historique-autre@example.test";
        client.inscrire(email, secretCompte);
        client.connecter(email, secretCompte);
        client.renouveler();
        client.verifierErreur(detail, "NOT_FOUND");
        client.verifierErreur("{historiqueAnalyses(projetId:" + projet.getId() + "){id}}", "NOT_FOUND");
        client.verifierErreur("{derniereAnalyse(projetId:" + projet.getId() + "){id}}", "NOT_FOUND");
        assertEquals(0, client.graphql("{tableauAnalyses{nombreProjets}}").at("/data/tableauAnalyses/nombreProjets").intValue());
    }

    @Test
    void analyseHorsTransactionEtConservationDuProjet() throws Exception {
        var projet = service.creerProjet("Cours", "Existant");
        var dependance = service.ajouterDependance(projet.getId().toString(), "g", "lib", "1");
        var autre = service.creerProjet("Autre", null);
        service.ajouterDependance(autre.getId().toString(), "g", "ignore", "2");
        var osv = mock(OsvClient.class);
        when(osv.rechercher(any())).thenAnswer(invocation -> {
            assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
            Dependance demandee = invocation.getArgument(0);
            assertEquals("lib", demandee.getArtifactId());
            return List.of();
        });
        var repository = contexte.getBean(ProjetRepository.class);
        var analyse = new AnalyseProjetService(repository, new AnalyseService(osv, mock(MavenCentralClient.class)), contexte.getBean(HistoriqueAnalyses.class));
        var bilan = analyse.analyserProjet(projet.getId(), false, null);
        assertEquals(1, bilan.getNombreAnalysees());
        assertEquals(dependance.getId(), bilan.resultats().getFirst().dependance().getId());
        verify(osv).rechercher(any());

        contexte.close();
        service = ouvrirService(url);
        var relu = service.obtenirProjet(projet.getId().toString());
        assertEquals(projet.getNom(), relu.getNom());
        assertEquals(projet.getDescription(), relu.getDescription());
        assertEquals(projet.getDateCreation(), relu.getDateCreation());
        var lignes = service.listerDependancesProjet(projet.getId().toString());
        assertEquals(1, lignes.size());
        assertEquals(dependance.getId(), lignes.getFirst().getId());
        assertEquals("g", lignes.getFirst().getGroupId());
        assertEquals("lib", lignes.getFirst().getArtifactId());
        assertEquals("1", lignes.getFirst().getVersion());
    }

    @Test
    void crudDependanceGraphQlPersistant() {
        String projetId = service.creerProjet("Cours", null).getId().toString();
        String autreProjet = service.creerProjet("Autre", null).getId().toString();
        var graphql = graphe();
        String liste = "query($p:ID!){listerDependancesProjet(projetId:$p){id}}";
        graphql.document(liste).variable("p", projetId).execute()
                .path("listerDependancesProjet").entityList(Object.class).hasSize(0);
        String ajout = """
                mutation($p:ID!,$a:String!){ajouterDependance(projetId:$p,groupId:" g ",artifactId:$a,version:"1"){id groupId}}
                """;
        var premiere = graphql.document(ajout).variable("p", projetId).variable("a", "a").execute();
        premiere.path("ajouterDependance.groupId").entity(String.class).isEqualTo("g");
        String id = premiere.path("ajouterDependance.id").entity(String.class).get();
        String soeur = graphql.document(ajout).variable("p", projetId).variable("a", "b").execute()
                .path("ajouterDependance.id").entity(String.class).get();
        graphql.document(ajout).variable("p", autreProjet).variable("a", "c").execute().errors().verify();
        graphql.document("""
                mutation($id:ID!){modifierDependance(id:$id,groupId:"g2",artifactId:"a2",version:"2"){id}}
                """).variable("id", id).execute().path("modifierDependance.id").entity(String.class).isEqualTo(id);

        contexte.close();
        service = ouvrirService(url);
        graphql = graphe();
        graphql.document(liste).variable("p", projetId).execute()
                .path("listerDependancesProjet[*].id").entityList(String.class).containsExactly(id, soeur);
        graphql.document("query($id:ID!){obtenirDependance(id:$id){groupId artifactId version}}")
                .variable("id", id).execute().path("obtenirDependance.groupId").entity(String.class).isEqualTo("g2")
                .path("obtenirDependance.artifactId").entity(String.class).isEqualTo("a2")
                .path("obtenirDependance.version").entity(String.class).isEqualTo("2");
        graphql.document("mutation($id:ID!){supprimerDependance(id:$id)}").variable("id", id).execute()
                .path("supprimerDependance").entity(Boolean.class).isEqualTo(true);
        graphql.document(liste).variable("p", projetId).execute()
                .path("listerDependancesProjet[*].id").entityList(String.class).containsExactly(soeur);
        assertEquals("Cours", service.obtenirProjet(projetId).getNom());
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "VULNVERSE_TEST_MAVEN_CENTRAL", matches = "true")
    void importeDixHuitDependancesSpringEtInterrogeOsv() {
        var starters = List.of("web", "security", "data-jpa", "graphql", "test", "actuator", "jdbc",
                "validation", "json", "aop", "cache", "mail", "websocket", "webflux", "thymeleaf", "batch");
        StringBuilder dependencies = new StringBuilder();
        for (String s : starters) dependencies.append("<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-")
                .append(s).append("</artifactId></dependency>");
        dependencies.append("<dependency><groupId>com.mysql</groupId><artifactId>mysql-connector-j</artifactId></dependency>");
        dependencies.append("<dependency><groupId>org.junit.jupiter</groupId><artifactId>junit-jupiter-api</artifactId></dependency>");
        String xml = """
                <project><modelVersion>4.0.0</modelVersion>
                <parent><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-parent</artifactId><version>3.5.16</version></parent>
                <groupId>fr.test</groupId><artifactId>cours</artifactId><version>1</version>
                <dependencyManagement><dependencies><dependency><groupId>org.junit</groupId><artifactId>junit-bom</artifactId>
                <version>5.12.2</version><type>pom</type><scope>import</scope></dependency></dependencies></dependencyManagement>
                <dependencies>%s</dependencies></project>
                """.formatted(dependencies);
        var client = graphe().mutate().responseTimeout(java.time.Duration.ofMinutes(5)).build();
        String operation = "query($xml:String!){resoudrePom(contenu:$xml){dependances{groupId artifactId version source origine erreur}}}";
        var lignes = client.document(operation).variable("xml", xml).execute().path("resoudrePom.dependances")
            .entityList(ResolutionPomService.EntreePom.class).get();
        assertEquals(18, lignes.size());
        var projet = service.creerProjet("Import Spring", null).getId().toString();
        for (var entree : lignes) {
            assertNull(entree.erreur(), entree.toString());
            String attendu = switch (entree.groupId()) {
                case "org.springframework.boot" -> "3.5.16";
                case "com.mysql" -> "9.7.0";
                case "org.junit.jupiter" -> "5.12.2";
                default -> throw new AssertionError(entree);
            };
            assertEquals(attendu, entree.version());
            assertEquals(entree.groupId().equals("org.junit.jupiter") ? "bom" : "parent", entree.source());
            service.ajouterDependance(projet, entree.groupId(), entree.artifactId(), entree.version());
        }
        assertEquals(18, service.listerDependancesProjet(projet).size());
        var bilan = service.analyserProjet(projet, false, null);
        assertEquals(18, bilan.getNombreAnalysees(), bilan.resultats().toString());
        System.out.println("Import MySQL et OSV : " + bilan.getNombreAnalysees() + " dépendances, " + bilan.getNombreVulnerabilitesTotal() + " avis.");
        try {
            String vraiPom = java.nio.file.Files.readString(java.nio.file.Path.of("pom.xml"));
            var reel = client.document(operation).variable("xml", vraiPom).execute().path("resoudrePom.dependances")
                .entityList(ResolutionPomService.EntreePom.class).get();
            for (var e : reel) {
                assertNull(e.erreur(), e.toString());
                System.out.println("POM du backend : " + e.groupId() + ":" + e.artifactId() + ":" + e.version() + " via " + e.origine());
            }
        } catch (java.io.IOException e) { throw new AssertionError(e); }
    }

    private GraphQlTester graphe() {
        return ExecutionGraphQlServiceTester.create(contexte.getBean(ExecutionGraphQlService.class));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{listerDependancesProjet(projetId:999){id}}",
            "mutation{ajouterDependance(projetId:999,groupId:\"g\",artifactId:\"a\",version:\"1\"){id}}",
            "{obtenirDependance(id:999){id}}",
            "mutation{modifierDependance(id:999,groupId:\"g\",artifactId:\"a\",version:\"1\"){id}}",
            "mutation{supprimerDependance(id:999)}"
    })
    void cibleCrudDependanceIntrouvable(String operation) {
        graphe().document(operation).execute().errors().satisfy(erreurs -> {
            assertEquals(1, erreurs.size());
            assertEquals("NOT_FOUND", erreurs.getFirst().getErrorType().toString());
        });
    }

    @Test
    void rechargeLesDependancesDuBonProjet() {
        var cours = new Projet("Cours", null);
        cours.ajouterDependance("org.slf4j", "slf4j-api", "2.0.16");
        cours.ajouterDependance("junit", "junit", "4.13.2");
        var autre = new Projet("Autre", null);
        autre.ajouterDependance("junit", "junit", "4.13.2");
        var repository = contexte.getBean(ProjetRepository.class);
        cours.setUtilisateur(proprietaire);
        autre.setUtilisateur(proprietaire);
        repository.save(cours);
        repository.save(autre);

        contexte.close();
        service = ouvrirService(url);
        var apresRedemarrage = contexte.getBean(ProjetRepository.class);
        contexte.getBean(TransactionTemplate.class).executeWithoutResult(transaction -> {
            var projet = apresRedemarrage.findById(cours.getId()).orElseThrow();
            assertFalse(Persistence.getPersistenceUtil().isLoaded(projet, "dependances"));
            var dependances = projet.getDependances();
            assertEquals(List.of("junit:junit:4.13.2", "org.slf4j:slf4j-api:2.0.16"), dependances.stream()
                    .map(d -> d.getGroupId() + ":" + d.getArtifactId() + ":" + d.getVersion()).sorted().toList());
            assertTrue(dependances.stream().allMatch(d -> d.getId() != null && d.getProjet() == projet));
            assertEquals(2L, dependances.stream().map(Dependance::getId).distinct().count());
        });

        assertTrue(service.supprimerProjet(cours.getId().toString()));
        var jdbc = contexte.getBean(JdbcTemplate.class);
        assertEquals(List.of(autre.getId()), jdbc.queryForList("SELECT projet_id FROM DEPENDANCE", Long.class));
    }

    @Test
    void refuseUneDependanceSansProjetExistant() {
        var jdbc = contexte.getBean(JdbcTemplate.class);
        String sql = "INSERT INTO DEPENDANCE(group_id, artifact_id, version, projet_id) VALUES ('g','a','1',?)";
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(sql, (Long) null));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(sql, 987L));
    }

    @Test
    void cyclePersistant() {
        assertTrue(service.listerProjets().isEmpty());
        var premier = service.creerProjet("  L'équipe  ", null);
        var second = service.creerProjet("Second", "Autre projet");
        assertTrue(premier.getId() > 0);
        assertNotEquals(premier.getId(), second.getId());
        assertEquals("L'équipe", premier.getNom());
        assertNull(premier.getDescription());
        assertEquals(premier.getDateCreation(), Instant.parse(premier.getDateCreation()).toString());

        contexte.close();
        service = ouvrirService(url);
        var lu = service.obtenirProjet(String.valueOf(premier.getId()));
        assertEquals("L'équipe", lu.getNom());
        assertEquals(premier.getDateCreation(), lu.getDateCreation());
        assertEquals(List.of("L'équipe", "Second"),
                service.listerProjets().stream().map(p -> p.getNom()).toList());

        var modifie = service.modifierProjet(String.valueOf(lu.getId()), "Nouveau", "L'analyse");
        assertEquals(lu.getId(), modifie.getId());
        assertEquals(lu.getDateCreation(), modifie.getDateCreation());
        assertEquals("Nouveau", modifie.getNom());
        assertEquals("L'analyse", service.obtenirProjet(String.valueOf(lu.getId())).getDescription());
        assertNull(service.modifierProjet(String.valueOf(lu.getId()), "Nouveau", null).getDescription());
        assertTrue(service.supprimerProjet(String.valueOf(lu.getId())));
        assertEquals(second.getId(), service.listerProjets().getFirst().getId());
        assertEquals(1, service.listerProjets().size());
    }

    @Test
    void conserveIdentifiantEtMicrosecondesImportes() {
        var jdbc = contexte.getBean(JdbcTemplate.class);
        jdbc.update("INSERT INTO PROJET(id, nom, date_creation, utilisateur_id) VALUES (42, ?, '2026-11-23 21:48:59.253812', ?)", "Témoin", proprietaire.getId());
        assertEquals("2026-11-23T21:48:59.253812Z", service.obtenirProjet("42").getDateCreation());
        assertTrue(service.creerProjet("Suivant", null).getId() > 42);
    }

    @Test
    void publieGraphQlEtGraphiQlSurHttp() throws Exception {
        var projet = service.creerProjet("Cours", null);
        var navigateur = demarrerHttp();
        navigateur.renouveler();
        assertTrue(navigateur.connecter(EMAIL_TEST, secretCompte).at("/data/connecter/id").isTextual());
        navigateur.renouveler();
        var resultat = navigateur.graphql("{ listerProjets { id nom description dateCreation } }");
        var json = new ObjectMapper();
        var attendu = json.createObjectNode().put("id", projet.getId().toString()).put("nom", "Cours")
                .putNull("description").put("dateCreation", projet.getDateCreation());
        assertEquals(json.createArrayNode().add(attendu), resultat.at("/data/listerProjets"));
        var interfaceWeb = navigateur.envoyer(navigateur.requete("/graphiql?path=/graphql").GET());
        assertEquals(200, interfaceWeb.statusCode());
        assertTrue(interfaceWeb.body().contains("GraphiQL"));
    }

    private ClientSessionTestHttp demarrerHttp() {
        contexte.close();
        contexte = new SpringApplicationBuilder(VulnVerseApplication.class)
                .run("--server.port=0", "--spring.datasource.url=" + url, "--spring.datasource.username=" + utilisateur,
                        "--spring.datasource.password=" + secret);
        int port = ((ServletWebServerApplicationContext) contexte).getWebServer().getPort();
        return new ClientSessionTestHttp(port);
    }

    @Test
    void sessionsCsrfEtIsolationDesComptes() throws Exception {
        var projet = service.creerProjet("Privé", null);
        var id = projet.getId().toString();
        var dep = service.ajouterDependance(id, "g", "a", "1").getId().toString();
        var historique = contexte.getBean(ProjetRepository.class).save(new Projet("Historique", null));
        var alice = demarrerHttp();
        int port = ((ServletWebServerApplicationContext) contexte).getWebServer().getPort();
        var bob = new ClientSessionTestHttp(port);
        assertEquals(403, bob.poster("{monProfil{id}}", Map.of()).statusCode());
        bob.renouveler();
        bob.verifierErreur("{monProfil{id}}", "UNAUTHORIZED");
        bob.verifierErreur("{listerProjets{id}}", "UNAUTHORIZED");
        bob.verifierErreur("{resoudrePom(contenu:\"<project/>\"){avertissements}}", "UNAUTHORIZED");
        bob.verifierErreur("{analyserDependance(groupId:\"g\",artifactId:\"a\",version:\"1\"){message}}", "UNAUTHORIZED");
        bob.verifierErreur("{rechercherCorrections(groupId:\"g\",artifactId:\"a\",version:\"1\"){message}}", "UNAUTHORIZED");

        String secretBob = UUID.randomUUID().toString();
        String email = "bob@example.test";
        assertEquals(email, bob.inscrire(" Bob@Example.Test ", secretBob).at("/data/inscrire/email").asText());
        assertEquals("BAD_REQUEST", bob.inscrire(email, secretBob).at("/errors/0/extensions/classification").asText());
        var compte = contexte.getBean(UtilisateurRepository.class).findByEmail(email).orElseThrow();
        assertTrue(contexte.getBean(BCryptPasswordEncoder.class).matches(secretBob, compte.hashPourAuthentification()));
        assertEquals("UNAUTHORIZED", bob.connecter(email, secretCompte).at("/errors/0/extensions/classification").asText());
        bob.verifierErreur("{monProfil{id}}", "UNAUTHORIZED");
        assertEquals(email, bob.connecter(email, secretBob).at("/data/connecter/email").asText());
        assertEquals(403, bob.poster("{monProfil{id}}", Map.of()).statusCode());
        bob.renouveler();
        assertEquals(email, bob.graphql("{monProfil{email}}").at("/data/monProfil/email").asText());
        assertTrue(bob.graphql("{listerProjets{id}}").required("data").required("listerProjets").isEmpty());
        for (var operation : List.of("{obtenirProjet(id:%s){id}}", "mutation{modifierProjet(id:%s,nom:\"X\"){id}}",
                "mutation{supprimerProjet(id:%s)}", "{listerDependancesProjet(projetId:%s){id}}",
                "mutation{ajouterDependance(projetId:%s,groupId:\"g\",artifactId:\"a\",version:\"1\"){id}}",
                "{analyserProjet(projetId:%s,avecCorrections:true){nomProjet}}")) {
            bob.verifierErreur(operation.formatted(id), "NOT_FOUND");
            bob.verifierErreur(operation.formatted(historique.getId()), "NOT_FOUND");
        }
        for (var operation : List.of("{obtenirDependance(id:%s){id}}",
                "mutation{modifierDependance(id:%s,groupId:\"g\",artifactId:\"a\",version:\"2\"){id}}",
                "mutation{supprimerDependance(id:%s)}")) {
            bob.verifierErreur(operation.formatted(dep), "NOT_FOUND");
        }
        String nouveau = bob.graphql("mutation{creerProjet(nom:\"Projet Bob\"){id}}")
                .required("data").required("creerProjet").required("id").asText();
        alice.renouveler();
        assertEquals(EMAIL_TEST, alice.connecter(EMAIL_TEST, secretCompte).at("/data/connecter/email").asText());
        alice.renouveler();
        alice.verifierErreur("{obtenirProjet(id:" + nouveau + "){id}}", "NOT_FOUND");
        assertTrue(bob.graphql("mutation{deconnecter}").at("/data/deconnecter").asBoolean());
        assertEquals(403, bob.poster("{monProfil{id}}", Map.of()).statusCode());
        bob.renouveler();
        bob.verifierErreur("{monProfil{id}}", "UNAUTHORIZED");
        assertEquals("Privé", alice.graphql("{obtenirProjet(id:" + id + "){nom}}").at("/data/obtenirProjet/nom").asText());
    }

    @Test
    void deuxInscriptionsConcurrentesNeCreentQuUnCompte() throws Exception {
        var premier = demarrerHttp();
        var second = new ClientSessionTestHttp(((ServletWebServerApplicationContext) contexte).getWebServer().getPort());
        premier.renouveler();
        second.renouveler();
        var depart = new java.util.concurrent.CyclicBarrier(2);
        String email = "concurrence@example.test";
        try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var appels = List.of(premier, second).stream().map(client -> executor.submit(() -> {
                depart.await(10, java.util.concurrent.TimeUnit.SECONDS);
                return client.inscrire(email, secretCompte);
            })).toList();
            var issues = new java.util.ArrayList<String>();
            for (var appel : appels) {
                var resultat = appel.get(30, java.util.concurrent.TimeUnit.SECONDS);
                issues.add(resultat.at("/data/inscrire/email").asText(
                        resultat.at("/errors/0/extensions/classification").asText()));
            }
            assertTrue(issues.containsAll(List.of(email, "BAD_REQUEST")));
        }
        assertEquals(1, contexte.getBean(JdbcTemplate.class).queryForObject(
                "SELECT COUNT(*) FROM UTILISATEUR WHERE email=?", Integer.class, email));
    }

    @Test
    void corsAutoriseUniquementLeFrontendDeclare() throws Exception {
        var client = demarrerHttp();
        for (var origine : List.of("http://localhost:8080", "http://localhost:5173", "http://localhost:5180")) {
            var reponse = client.envoyer(client.requete("/graphql").header("Origin", origine)
                    .header("Access-Control-Request-Method", "POST")
                    .header("Access-Control-Request-Headers", "content-type,x-csrf-token")
                    .method("OPTIONS", java.net.http.HttpRequest.BodyPublishers.noBody()));
            if (origine.equals("http://localhost:8080")) {
                assertEquals(200, reponse.statusCode());
                assertEquals(origine, reponse.headers().firstValue("access-control-allow-origin").orElseThrow());
                assertEquals("true", reponse.headers().firstValue("access-control-allow-credentials").orElseThrow());
            } else {
                assertEquals(403, reponse.statusCode());
            }
        }
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   "})
    void nomObligatoire(String nom) {
        var projet = service.creerProjet("Valide", null);
        assertThrows(IllegalArgumentException.class, () -> service.creerProjet(nom, null));
        assertThrows(IllegalArgumentException.class, () -> service.modifierProjet(String.valueOf(projet.getId()), nom, null));
        assertEquals("Valide", service.obtenirProjet(String.valueOf(projet.getId())).getNom());
    }

    @ParameterizedTest
    @ValueSource(longs = {0, -1, 500})
    void idInvalideOuInexistant(long valeur) {
        String id = String.valueOf(valeur);
        Class<? extends RuntimeException> erreur = valeur > 0 ? NoSuchElementException.class : IllegalArgumentException.class;
        assertThrows(erreur, () -> service.obtenirProjet(id));
        assertThrows(erreur, () -> service.modifierProjet(id, "Nom", null));
        assertThrows(erreur, () -> service.supprimerProjet(id));
    }

    @Test
    void baseInaccessible() {
        contexte.getBean(JdbcTemplate.class).execute("ALTER TABLE PROJET RENAME TO PROJET_INDISPONIBLE");
        assertThrows(DataAccessException.class, service::listerProjets);
    }
}
