package com.vulnverse.client;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.vulnverse.entity.Dependance;
import com.vulnverse.entity.Vulnerabilite;

import org.springframework.stereotype.Component;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

@Component
public class OsvClient {
    private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(OsvClient.class);
    private static final ObjectMapper JSON = new ObjectMapper()
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    private final HttpClient http;
    private final URI adresse;
    private final Duration delai;

    public OsvClient() {
        this(URI.create("https://api.osv.dev/v1/query"), Duration.ofSeconds(30));
    }

    public OsvClient(URI adresse, Duration delai) {
        this.adresse = adresse;
        this.delai = delai;
        this.http = HttpClient.newBuilder().connectTimeout(delai).build();
    }

    public List<Vulnerabilite> rechercher(Dependance dependance) throws IOException, InterruptedException {
        ObjectNode requete = JSON.createObjectNode();
        requete.put("version", dependance.getVersion());
        ObjectNode paquet = requete.putObject("package");
        paquet.put("name", dependance.getGroupId() + ":" + dependance.getArtifactId());
        paquet.put("ecosystem", "Maven");

        List<Vulnerabilite> resultats = new ArrayList<>();
        var jetons = new HashSet<String>();
        while (true) {
            long debut = System.nanoTime();
            int statut = 0;
            String etape = "transport";
            try {
                var reponse = envoyer(requete);
                statut = reponse.statusCode();
                etape = "statut HTTP";
                if (statut != 200) {
                    throw new IOException("Réponse HTTP OSV " + statut);
                }
                etape = "validation";
                JsonNode page = decoder(reponse.body());
                for (JsonNode avis : page.path("vulns")) {
                    resultats.add(convertirAvis(avis));
                }
                String suivant = texte(page, "next_page_token");
                if (suivant == null) {
                    return resultats;
                }
                if (!jetons.add(suivant)) {
                    throw new IOException("Jeton de pagination OSV répété.");
                }
                requete.put("page_token", suivant);
            } catch (IOException | InterruptedException e) {
                LOG.warn("OSV étape={} page={} coordonnées={}:{}:{} tentative=1 duréeMs={} statut={} exception={}",
                        etape, jetons.size() + 1, dependance.getGroupId(), dependance.getArtifactId(), dependance.getVersion(),
                        (System.nanoTime() - debut) / 1_000_000, statut, e.getClass().getSimpleName());
                if (e instanceof InterruptedException) {
                    Thread.currentThread().interrupt();
                }
                throw e;
            }
        }
    }

    private Vulnerabilite convertirAvis(JsonNode avis) throws IOException {
        String id = texte(avis, "id");
        if (id == null) {
            throw new IOException("Identifiant OSV manquant.");
        }
        String resume = texte(avis, "summary");
        String details = texte(avis, "details");
        return new Vulnerabilite(id, resume, details, reference(avis), gravite(avis));
    }

    private HttpResponse<String> envoyer(ObjectNode contenu) throws IOException, InterruptedException {
        HttpRequest requete = HttpRequest.newBuilder(adresse)
                .timeout(delai)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(contenu)))
                .build();
        return http.send(requete, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private JsonNode decoder(String corps) throws IOException {
        JsonNode page = JSON.readTree(corps);
        if (page != null && (page.has("error") || page.has("errors"))) {
            throw new IOException("OSV signale une erreur dans sa réponse.");
        }
        if (page == null || !page.isObject()) {
            throw new IOException("Format de réponse OSV inattendu.");
        }
        if (page.has("vulns") && !page.get("vulns").isArray()) {
            throw new IOException("Format de réponse OSV inattendu.");
        }
        // OSV peut renvoyer un objet vide quand aucun avis n'est disponible.
        if (!page.isEmpty() && !page.has("vulns") && !page.has("next_page_token")) {
            throw new IOException("Format de réponse OSV inattendu.");
        }
        return page;
    }

    private static String texte(JsonNode objet, String cle) throws IOException {
        JsonNode valeur = objet.path(cle);
        if (valeur.isMissingNode() || valeur.isNull()) {
            return null;
        }
        if (!valeur.isTextual()) {
            throw new IOException("Champ OSV de type inattendu : " + cle);
        }
        return valeur.textValue().isBlank() ? null : valeur.textValue();
    }

    private static String reference(JsonNode avis) throws IOException {
        String premiere = null;
        for (JsonNode reference : avis.path("references")) {
            String url = texte(reference, "url");
            if (url != null && "ADVISORY".equals(texte(reference, "type"))) {
                return url;
            }
            if (premiere == null) {
                premiere = url;
            }
        }
        return premiere;
    }

    private static String gravite(JsonNode avis) throws IOException {
        String niveau = texte(avis.path("database_specific"), "severity");
        if (niveau != null) {
            return niveau;
        }
        for (JsonNode mesure : avis.path("severity")) {
            String score = texte(mesure, "score");
            String type = texte(mesure, "type");
            if (type != null && score != null) {
                return type + " : " + score;
            }
        }
        return null;
    }
}
