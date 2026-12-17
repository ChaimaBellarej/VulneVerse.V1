package com.vulnverse.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import com.vulnverse.client.OsvClient;
import com.vulnverse.client.MavenCentralClient;
import static org.mockito.Mockito.mock;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.*;

class AnalyseDependanceTest {
    private HttpServer serveur;
    private URI adresse;
    private AnalyseService service;
    private final List<String> requetes = new CopyOnWriteArrayList<>();

    @BeforeEach
    void demarrer() throws Exception {
        serveur = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        adresse = URI.create("http://127.0.0.1:" + serveur.getAddress().getPort() + "/v1/query");
        service = new AnalyseService(new OsvClient(adresse, Duration.ofSeconds(5)), mock(MavenCentralClient.class));
        serveur.start();
    }

    @AfterEach
    void arreter() {
        serveur.stop(0);
    }

    private void simuler(int statut, String... pages) {
        var reponses = new ArrayList<>(List.of(pages));
        serveur.createContext("/v1/query", echange -> {
            try (echange) {
                requetes.add(new String(echange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                byte[] corps = reponses.removeFirst().getBytes(StandardCharsets.UTF_8);
                echange.sendResponseHeaders(statut, corps.length);
                echange.getResponseBody().write(corps);
            }
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"vulns\":[]}"})
    void rechercheVide(String page) throws Exception {
        simuler(200, page);
        var resultat = service.analyserDependance(" groupe ", "lib", " 1 ");
        assertTrue(resultat.isAnalyseEffectuee());
        assertEquals(0, resultat.getNombreVulnerabilites());
        assertTrue(resultat.getVulnerabilites().isEmpty());
        var json = new ObjectMapper();
        assertEquals(json.readTree("""
                {"package":{"name":"groupe:lib","ecosystem":"Maven"},"version":"1"}
                """), json.readTree(requetes.getFirst()));
    }

    @Test
    void assembleLesPagesEtRespecteLesDonneesAbsentes() throws Exception {
        simuler(200, """
                {"vulns":[{"id":"TEST-A"}],"next_page_token":"suite"}
                """, """
                {"vulns":[{"id":"TEST-B","summary":"Résumé de test","details":"Description de test",
                "database_specific":{"severity":"LOW"},
                "references":[{"type":"WEB","url":"https://example.test/page"},
                              {"type":"ADVISORY","url":"https://example.test/avis"}]}]}
                """);
        var resultat = service.analyserDependance("groupe", "lib", "1");
        assertEquals("suite", new ObjectMapper().readTree(requetes.get(1)).get("page_token").textValue());
        assertEquals(2, resultat.getNombreVulnerabilites());
        var premier = resultat.getVulnerabilites().getFirst();
        assertEquals("TEST-A", premier.getId());
        assertNull(premier.getGravite());
        assertNull(premier.getReferenceUrl());
        var second = resultat.getVulnerabilites().getLast();
        assertEquals("LOW", second.getGravite());
        assertEquals("Résumé de test", second.getResume());
        assertEquals("Description de test", second.getDetails());
        assertEquals("https://example.test/avis", second.getReferenceUrl());
    }

    @Test
    void refuseUnJetonDePaginationRepete() {
        String page = "{\"next_page_token\":\"suite\"}";
        simuler(200, page, page);
        verifierFauteServeur();
        assertEquals(2, requetes.size());
    }

    @Test
    void versionBlanche() {
        assertThrows(IllegalArgumentException.class, () -> service.analyserDependance("g", "a", " "));
    }

    @Test
    void erreurHttpEnDeuxiemePage() {
        serveur.createContext("/v1/query", echange -> {
            try (echange) {
                String corps = new String(echange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                if (corps.contains("page_token")) {
                    echange.sendResponseHeaders(503, -1);
                } else {
                    byte[] page = """
                            {"vulns":[{"id":"TEST-A"}],"next_page_token":"suite"}
                            """.getBytes(StandardCharsets.UTF_8);
                    echange.sendResponseHeaders(200, page.length);
                    echange.getResponseBody().write(page);
                }
            }
        });
        verifierFauteServeur();
    }

    @ParameterizedTest
    @ValueSource(strings = {"{", "{} {}", "[]", "{\"vulns\":null}", "{\"vulns\":[{}]}", "{\"error\":\"indisponible\",\"vulns\":[]}"})
    void reponseInvalide(String page) {
        simuler(200, page);
        verifierFauteServeur();
    }

    @Test
    void delaiDepasse() {
        serveur.createContext("/v1/query", echange -> {
            try (echange) {
                Thread.sleep(400);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        service = new AnalyseService(new OsvClient(adresse, Duration.ofMillis(100)), mock(MavenCentralClient.class));
        verifierFauteServeur();
    }

    private void verifierFauteServeur() {
        assertThrows(IllegalStateException.class, () -> service.analyserDependance("g", "a", "1"));
    }
}
