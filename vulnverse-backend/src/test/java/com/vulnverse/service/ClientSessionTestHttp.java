package com.vulnverse.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

final class ClientSessionTestHttp {
    private final URI base;
    private final HttpClient http = HttpClient.newBuilder().cookieHandler(new CookieManager()).build();
    private final ObjectMapper json = new ObjectMapper();
    private String jeton;

    ClientSessionTestHttp(int port) {
        base = URI.create("http://localhost:" + port);
    }

    HttpResponse<String> envoyer(HttpRequest.Builder requete) throws Exception {
        return http.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpRequest.Builder requete(String chemin) {
        return HttpRequest.newBuilder(base.resolve(chemin));
    }

    void renouveler() throws Exception {
        var reponse = envoyer(requete("/csrf").GET());
        assertEquals(200, reponse.statusCode());
        jeton = json.readTree(reponse.body()).required("token").asText();
    }

    HttpResponse<String> poster(String operation, Map<String, String> variables) throws Exception {
        String corps = json.writeValueAsString(Map.of("query", operation, "variables", variables));
        var requete = requete("/graphql").header("Content-Type", "application/json");
        if (jeton != null) {
            requete.header("X-CSRF-TOKEN", jeton);
        }
        return envoyer(requete.POST(HttpRequest.BodyPublishers.ofString(corps)));
    }

    JsonNode graphql(String operation, Map<String, String> variables) throws Exception {
        var reponse = poster(operation, variables);
        assertEquals(200, reponse.statusCode());
        return json.readTree(reponse.body());
    }

    JsonNode graphql(String operation) throws Exception {
        return graphql(operation, Map.of());
    }

    JsonNode connecter(String email, String secret) throws Exception {
        return graphql("mutation($e:String!,$p:String!){connecter(email:$e,motDePasse:$p){id email}}",
                Map.of("e", email, "p", secret));
    }

    JsonNode inscrire(String email, String secret) throws Exception {
        return graphql("mutation($e:String!,$p:String!){inscrire(nom:\"TP\",email:$e,motDePasse:$p){id email nom}}",
                Map.of("e", email, "p", secret));
    }

    void verifierErreur(String operation, String classification) throws Exception {
        assertEquals(classification, graphql(operation).at("/errors/0/extensions/classification").asText(), operation);
    }
}
