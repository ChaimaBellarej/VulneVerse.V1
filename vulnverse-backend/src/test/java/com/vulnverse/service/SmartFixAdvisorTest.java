package com.vulnverse.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpHandler;
import com.vulnverse.client.MavenCentralClient;
import com.vulnverse.client.OsvClient;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.*;

class SmartFixAdvisorTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private HttpServer serveur;
    private AnalyseService service;
    private MavenCentralClient central;
    private final AtomicInteger appelsCentral = new AtomicInteger();
    private volatile HttpHandler comportementCentral;
    private final List<String> analyses = new CopyOnWriteArrayList<>();
    private volatile String chemin;
    private String page;
    private int statutCentral = 200;
    private String versionEnEchec;

    @BeforeEach
    void preparer() throws IOException {
        serveur = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        serveur.createContext("/maven2/", echange -> {
            chemin = echange.getRequestURI().toString();
            appelsCentral.incrementAndGet();
            comportementCentral.handle(echange);
        });
        serveur.createContext("/v1/query", echange -> {
            String version = JSON.readTree(echange.getRequestBody()).get("version").textValue();
            analyses.add(version);
            if (version.equals(versionEnEchec)) {
                repondre(echange, 503, "{}");
                return;
            }
            var avis = JSON.createObjectNode();
            var liste = avis.putArray("vulns");
            if (version.equals("1.0") || version.equals("1.10")) {
                liste.addObject().put("id", "TEST-A");
            }
            if (version.equals("1.0")) {
                liste.addObject().put("id", "TEST-B");
            }
            repondre(echange, 200, avis.toString());
        });
        var base = URI.create("http://127.0.0.1:" + serveur.getAddress().getPort());
        var delai = Duration.ofSeconds(3);
        comportementCentral = echange -> repondre(echange, statutCentral, page);
        central = new MavenCentralClient(base.resolve("/maven2/"), delai);
        service = new AnalyseService(new OsvClient(base.resolve("/v1/query"), delai), central);
        serveur.start();
    }

    @AfterEach
    void arreter() {
        serveur.stop(0);
    }

    private static void repondre(HttpExchange echange, int statut, String corps) throws IOException {
        try (echange) {
            byte[] octets = corps.getBytes(StandardCharsets.UTF_8);
            echange.sendResponseHeaders(statut, octets.length);
            echange.getResponseBody().write(octets);
        }
    }

    private void publier(String... versions) {
        var xml = new StringBuilder("<metadata><groupId>g</groupId><artifactId>lib</artifactId><versioning><versions>");
        for (String v : versions) xml.append("<version>").append(v).append("</version>");
        page = xml.append("</versions></versioning></metadata>").toString();
    }

    @Test
    void classeCompareEtLimiteLesAnalyses() {
        publier("1.0", "1.0.0", "1.9", "1.10", "1.8", "1.7", "1.6", "1.5", "1.9", "2.0-rc1");
        var resultat = service.rechercherCorrections(" g ", "lib", "1.0");
        assertEquals(List.of("1.0", "1.10", "1.9", "1.8", "1.7", "1.6"), analyses);
        assertEquals("/maven2/g/lib/maven-metadata.xml", chemin);
        assertEquals(5, resultat.getSuggestions().size());
        assertEquals(2, resultat.getNombreVulnerabilitesActuelles());
        var premiere = resultat.getSuggestions().getFirst();
        assertEquals("1.10", premiere.getVersionCandidate());
        assertEquals(1, premiere.getNombreVulnerabilites());
        assertEquals(1, premiere.getDiminutionAvis());
        var seconde = resultat.getSuggestions().get(1);
        assertEquals(0, seconde.getNombreVulnerabilites());
        assertEquals(2, seconde.getDiminutionAvis());
        assertTrue(seconde.getMessage().contains("Aucun avis"));
        assertFalse(resultat.getMessage().contains("partielle"));
    }

    @Test
    void aucuneSuperieure() {
        publier("0.9", "1.0.0");
        var resultat = service.rechercherCorrections("g", "lib", "1.0");
        assertTrue(resultat.getSuggestions().isEmpty());
        assertTrue(resultat.getMessage().contains("Aucune version supérieure"));
        assertEquals(List.of("1.0"), analyses);
    }

    @Test
    void introuvable() {
        statutCentral = 404;
        page = "";
        var erreur = assertThrows(AnalyseService.ConsultationImpossible.class, () -> service.rechercherCorrections("g", "lib", "1.0"));
        assertTrue(erreur.getMessage().contains("introuvables"));
        assertEquals(List.of("1.0"), analyses);
    }

    @Test
    void erreurCentral() {
        statutCentral = 503;
        page = "{}";
        verifierFaute("1.0", IllegalStateException.class);
        assertEquals(2, appelsCentral.get());
    }

    @ParameterizedTest
    @ValueSource(strings = {"<metadata>", "<metadata/>", "<!DOCTYPE metadata><metadata/>",
            "<metadata><groupId>g</groupId><artifactId>lib</artifactId><versioning><versions/></versioning></metadata>"})
    void pageInvalide(String invalide) {
        page = invalide;
        verifierFaute("1.0", IllegalStateException.class);
        assertEquals(1, appelsCentral.get());
    }

    @ParameterizedTest
    @ValueSource(strings = {"1.0", "1.1"})
    void erreurOsv(String version) {
        publier("1.1");
        versionEnEchec = version;
        verifierFaute("1.0", IllegalStateException.class);
    }

    @Test
    void indisponibilitePuisSuccesSansReanalyserLaVersionActuelle() {
        publier("2.0");
        comportementCentral = e -> repondre(e, appelsCentral.get() == 1 ? 503 : 200, page);
        var resultat = service.rechercherCorrections("g", "lib", "1.0");
        assertEquals(1, resultat.getSuggestions().size());
        assertEquals(List.of("1.0", "2.0"), analyses);
        assertEquals(2, appelsCentral.get());
    }

    @Test
    void timeoutPuisSucces() throws Exception {
        publier("2.0");
        var premiere = new AtomicReference<HttpExchange>();
        comportementCentral = e -> {
            if (appelsCentral.get() == 1) {
                // La première réponse annonce un corps, mais ne le termine pas.
                e.sendResponseHeaders(200, 100);
                premiere.set(e);
            } else {
                repondre(e, 200, page);
            }
        };
        var client = new MavenCentralClient(URI.create("http://127.0.0.1:" + serveur.getAddress().getPort()
                + "/maven2/"), Duration.ofMillis(500));
        try {
            assertEquals(List.of("2.0"), client.rechercherVersions("g", "lib").versions());
            assertEquals(2, appelsCentral.get());
        } finally {
            if (premiere.get() != null) premiere.get().close();
        }
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void respecteRetryAfter(boolean enSecondes) throws Exception {
        publier("1.0");
        var echeance = new AtomicReference<Instant>();
        var deuxieme = new AtomicReference<Instant>();
        comportementCentral = e -> {
            if (appelsCentral.get() == 1) {
                var maintenant = Instant.now();
                var date = Instant.ofEpochSecond(maintenant.getEpochSecond() + 2);
                echeance.set(enSecondes ? maintenant.plusSeconds(1) : date);
                e.getResponseHeaders().set("Retry-After", enSecondes ? "1" :
                        DateTimeFormatter.RFC_1123_DATE_TIME.format(date.atZone(ZoneOffset.UTC)));
                repondre(e, 429, "{}");
            } else {
                deuxieme.set(Instant.now());
                repondre(e, 200, page);
            }
        };
        assertEquals(List.of("1.0"), central.rechercherVersions("g", "lib").versions());
        assertEquals(2, appelsCentral.get());
        assertFalse(deuxieme.get().isBefore(echeance.get()));
    }

    @Test
    void refuseUneAttenteSuperieureAuBudget() {
        comportementCentral = e -> {
            e.getResponseHeaders().set("Retry-After", "120");
            repondre(e, 429, "{}");
        };
        var erreur = assertThrows(IOException.class, () -> central.rechercherVersions("g", "lib"));
        assertTrue(erreur.getMessage().contains("Budget"));
        assertEquals(1, appelsCentral.get());
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 401, 403, 404, 500})
    void statutNonRelancable(int statut) {
        statutCentral = statut;
        page = "{}";
        assertThrows(IOException.class, () -> central.rechercherVersions("g", "lib"));
        assertEquals(1, appelsCentral.get());
    }

    @ParameterizedTest
    @ValueSource(strings = {"bad/group", ".bad", "bad..group", "bad%2Fgroup"})
    void groupeInvalideSansRequete(String groupe) {
        assertThrows(IllegalArgumentException.class, () -> central.rechercherVersions(groupe, "lib"));
        assertEquals(0, appelsCentral.get());
    }

    @Test
    void refuseArtefactInvalide() {
        assertThrows(IllegalArgumentException.class, () -> central.rechercherVersions("g", "../lib"));
        assertEquals(0, appelsCentral.get());
    }

    @Test
    void verifieCoordonneesEtChemin() throws Exception {
        publier("1.0", "1.1");
        assertThrows(IOException.class, () -> central.rechercherVersions("org.example", "outil"));
        assertEquals("/maven2/org/example/outil/maven-metadata.xml", chemin);
        assertEquals(1, appelsCentral.get());
    }

    @Test
    void refuseCorpsTropGrandSansContentLength() {
        comportementCentral = e -> {
            try (e) {
                e.sendResponseHeaders(200, 0);
                e.getResponseBody().write(new byte[512 * 1024 + 1]);
            }
        };
        assertThrows(IOException.class, () -> central.rechercherVersions("g", "lib"));
        assertEquals(1, appelsCentral.get());
    }

    @Test
    void redirectionIgnoree() {
        comportementCentral = e -> {
            e.getResponseHeaders().set("Location", "/maven2/autre");
            repondre(e, 302, "");
        };
        assertThrows(IOException.class, () -> central.rechercherVersions("g", "lib"));
        assertEquals(1, appelsCentral.get());
    }

    @Test
    void interruptionPendantLaRequete() throws Exception {
        var recue = new CountDownLatch(1);
        var echange = new AtomicReference<HttpExchange>();
        comportementCentral = e -> {
            echange.set(e);
            recue.countDown();
        };
        var thread = new AtomicReference<Thread>();
        try (var executor = Executors.newSingleThreadExecutor()) {
            var interrompu = executor.submit(() -> {
                thread.set(Thread.currentThread());
                assertThrows(InterruptedException.class, () -> central.rechercherVersions("g", "lib"));
                return Thread.currentThread().isInterrupted();
            });
            assertTrue(recue.await(2, TimeUnit.SECONDS));
            thread.get().interrupt();
            assertTrue(interrompu.get(2, TimeUnit.SECONDS));
            assertEquals(1, appelsCentral.get());
        } finally {
            if (echange.get() != null) echange.get().close();
        }
    }

    @Test
    void echecApresUneCandidateAnalysee() {
        publier("1.2", "1.1");
        versionEnEchec = "1.1";
        assertThrows(AnalyseService.ConsultationImpossible.class, () -> service.rechercherCorrections("g", "lib", "1.0"));
        assertEquals(List.of("1.0", "1.2", "1.1"), analyses);
    }

    @Test
    void parametreManquant() {
        verifierFaute(" ", IllegalArgumentException.class);
        assertTrue(analyses.isEmpty());
        assertNull(chemin);
    }

    private void verifierFaute(String version, Class<? extends RuntimeException> type) {
        assertThrows(type, () -> service.rechercherCorrections("g", "lib", version));
    }
}
