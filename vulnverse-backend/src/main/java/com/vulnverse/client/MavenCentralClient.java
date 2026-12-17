package com.vulnverse.client;

import java.io.ByteArrayInputStream;
import java.io.FileNotFoundException;
import java.nio.ByteBuffer;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.Flow;
import java.util.regex.Pattern;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import javax.xml.xpath.XPathConstants;
import javax.xml.xpath.XPathExpressionException;
import javax.xml.xpath.XPathFactory;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.SAXException;
import org.springframework.stereotype.Component;
import java.io.IOException;
import java.net.SocketException;
import java.net.UnknownHostException;
import java.nio.channels.UnresolvedAddressException;
import javax.net.ssl.SSLException;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.http.HttpTimeoutException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.LinkedHashSet;
import java.util.List;

@Component
public class MavenCentralClient {
    private static final Duration BUDGET = Duration.ofSeconds(8);
    private static final Duration PAUSE = Duration.ofMillis(250);
    private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(MavenCentralClient.class);
    private static final URI DEPOT = URI.create("https://repo.maven.apache.org/maven2/");
    private static final int MAX_OCTETS = 512 * 1024;
    private static final Pattern GROUPE = Pattern.compile("[A-Za-z0-9_][A-Za-z0-9_-]*(?:\\.[A-Za-z0-9_][A-Za-z0-9_-]*)*");
    private static final Pattern ARTEFACT = Pattern.compile("[A-Za-z0-9_][A-Za-z0-9_.-]*");
    private final URI adresse;
    private final Duration delai;
    private final HttpClient http;

    public record PageVersions(List<String> versions, boolean tronquee) {}

    public MavenCentralClient() {
        this(DEPOT, Duration.ofSeconds(4));
    }

    public MavenCentralClient(URI adresse, Duration delai) {
        // Le constructeur injectable sert aux serveurs HTTP de test sur loopback.
        if (!DEPOT.equals(adresse) && !("http".equals(adresse.getScheme()) && "127.0.0.1".equals(adresse.getHost())
                && adresse.getUserInfo() == null && adresse.getQuery() == null && adresse.getFragment() == null
                && adresse.getPath().endsWith("/"))) {
            throw new IllegalArgumentException("Dépôt Maven non autorisé.");
        }
        this.adresse = adresse;
        this.delai = delai;
        this.http = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).connectTimeout(delai).build();
    }

    public PageVersions rechercherVersions(String groupId, String artifactId)
            throws IOException, InterruptedException {
        if (groupId == null || groupId.length() > 255 || !GROUPE.matcher(groupId).matches()
                || artifactId == null || artifactId.length() > 255 || !ARTEFACT.matcher(artifactId).matches()) {
            throw new IllegalArgumentException("Coordonnées Maven invalides.");
        }
        String cheminGroupe = groupId.replace('.', '/');
        URI uri = adresse.resolve(cheminGroupe + "/" + artifactId + "/maven-metadata.xml");
        long fin = System.nanoTime() + BUDGET.toNanos();
        for (int tentative = 1; ; tentative++) {
            long debut = System.nanoTime();
            long restant = fin - debut;
            if (restant <= 0) {
                throw new HttpTimeoutException("Budget Maven Central épuisé.");
            }
            Duration limite = Duration.ofNanos(Math.min(delai.toNanos(), restant));
            int statut = 0;
            String etape = "transport";
            Duration pause = PAUSE;
            try {
                var reponse = envoyer(uri, limite);
                statut = reponse.statusCode();
                if (statut == 200) {
                    etape = "validation";
                    var page = decoder(reponse.body(), groupId, artifactId);
                    if (System.nanoTime() - fin >= 0) {
                        throw new HttpTimeoutException("Budget Maven Central épuisé pendant la validation.");
                    }
                    return page;
                }
                etape = "statut HTTP";
                if (statut == 404) {
                    throw new FileNotFoundException("Métadonnées Maven introuvables.");
                }
                if (transitoire(statut) && tentative == 1) {
                    pause = attente(reponse.headers().firstValue("Retry-After").orElse(null));
                }
                throw new IOException("Réponse HTTP Maven Central " + statut);
            } catch (IOException e) {
                LOG.warn("Maven Central étape={} coordonnées={}:{} tentative={} duréeMs={} statut={} exception={}",
                        etape, groupId, artifactId, tentative, tempsMs(debut), statut, e.getClass().getSimpleName());
                if (tentative == 2) {
                    throw e;
                }
                // Sans statut HTTP, la décision dépend de la cause réseau.
                boolean relancer = transitoire(statut);
                if (statut == 0) {
                    relancer = connexionTransitoire(e);
                }
                if (!relancer) {
                    throw e;
                }
                if (pause.compareTo(Duration.ofNanos(fin - System.nanoTime())) >= 0) {
                    LOG.warn("Maven Central budget de relance insuffisant pour {}:{} après HTTP {}", groupId, artifactId, statut);
                    throw new IOException("Budget de relance Maven Central insuffisant.", e);
                }
            } catch (InterruptedException e) {
                throw interruption(e, groupId, artifactId, tentative, debut);
            }
            try {
                Thread.sleep(pause);
            } catch (InterruptedException e) {
                throw interruption(e, groupId, artifactId, tentative, debut);
            }
        }
    }

    private static long tempsMs(long debut) {
        return TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - debut);
    }

    private static InterruptedException interruption(InterruptedException e, String groupe, String artefact,
                                                       int tentative, long debut) {
        Thread.currentThread().interrupt();
        LOG.warn("Maven Central étape=attente ou transport coordonnées={}:{} tentative={} duréeMs={} exception=InterruptedException",
                groupe, artefact, tentative, tempsMs(debut));
        return e;
    }

    private HttpResponse<byte[]> envoyer(URI uri, Duration limite) throws IOException, InterruptedException {
        if (Thread.currentThread().isInterrupted()) {
            throw new InterruptedException();
        }
        var requete = HttpRequest.newBuilder(uri).timeout(limite).header("Accept", "application/xml").GET().build();
        var appel = http.sendAsync(requete, info -> new CorpsLimite());
        try {
            // Le délai couvre aussi la lecture du corps après réception des en-têtes.
            return appel.get(limite.toNanos(), TimeUnit.NANOSECONDS);
        } catch (TimeoutException e) {
            appel.cancel(true);
            throw new HttpTimeoutException("Délai de lecture Maven Central dépassé.");
        } catch (InterruptedException e) {
            appel.cancel(true);
            throw e;
        } catch (ExecutionException e) {
            if (e.getCause() instanceof IOException io) {
                throw io;
            }
            throw new IOException("Transport Maven Central en échec.", e.getCause());
        }
    }

    private static boolean transitoire(int statut) {
        return statut == 429 || statut == 502 || statut == 503 || statut == 504;
    }

    private static boolean connexionTransitoire(IOException erreur) {
        boolean transitoire = false;
        for (Throwable cause = erreur; cause != null; cause = cause.getCause()) {
            if (cause instanceof SSLException || cause instanceof UnknownHostException
                    || cause instanceof UnresolvedAddressException || cause instanceof java.net.BindException) {
                return false;
            }
            if (cause instanceof HttpTimeoutException || cause instanceof SocketTimeoutException
                    || cause instanceof SocketException
                    || cause instanceof java.io.EOFException) {
                transitoire = true;
            }
        }
        return transitoire;
    }

    private static Duration attente(String valeur) {
        if (valeur == null) {
            return PAUSE;
        }
        valeur = valeur.strip();
        if (valeur.matches("[0-9]+")) {
            try {
                return Duration.ofSeconds(Long.parseLong(valeur));
            } catch (NumberFormatException horsLimite) {
                return BUDGET;
            }
        }
        try {
            var date = ZonedDateTime.parse(valeur, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant();
            var pause = Duration.between(Instant.now(), date);
            return pause.isNegative() ? Duration.ZERO : pause;
        } catch (DateTimeParseException invalide) {
            return PAUSE;
        }
    }

    /** Contrôle les octets reçus, y compris pour un transfert sans Content-Length. */
    private static final class CorpsLimite implements HttpResponse.BodySubscriber<byte[]> {
        private final HttpResponse.BodySubscriber<byte[]> corps = HttpResponse.BodySubscribers.ofByteArray();
        private Flow.Subscription abonnement;
        private int restant = MAX_OCTETS;

        @Override public CompletionStage<byte[]> getBody() { return corps.getBody(); }
        @Override public void onSubscribe(Flow.Subscription s) { abonnement = s; corps.onSubscribe(s); }
        @Override public void onNext(List<ByteBuffer> blocs) {
            for (ByteBuffer bloc : blocs) {
                if (bloc.remaining() > restant) {
                    abonnement.cancel();
                    corps.onError(new IOException("Métadonnées Maven trop volumineuses."));
                    return;
                }
                restant -= bloc.remaining();
            }
            corps.onNext(blocs);
        }
        @Override public void onError(Throwable erreur) { corps.onError(erreur); }
        @Override public void onComplete() { corps.onComplete(); }
    }

    private Document lireDocumentXml(byte[] corps) throws ParserConfigurationException, SAXException, IOException {
        var factory = DocumentBuilderFactory.newInstance();
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        factory.setAttribute("jdk.xml.maxElementDepth", "32");
        factory.setXIncludeAware(false);
        var lecteur = factory.newDocumentBuilder();
        lecteur.setErrorHandler(new org.xml.sax.helpers.DefaultHandler());
        return lecteur.parse(new ByteArrayInputStream(corps));
    }

    private PageVersions decoder(byte[] corps, String groupId, String artifactId) throws IOException {
        try {
            Document document = lireDocumentXml(corps);
            var xpath = XPathFactory.newInstance().newXPath();
            if (!groupId.equals(xpath.evaluate("/metadata/groupId", document))
                    || !artifactId.equals(xpath.evaluate("/metadata/artifactId", document))
                    || !(Boolean) xpath.evaluate("count(/metadata/groupId)=1 and count(/metadata/artifactId)=1"
                            + " and count(/metadata/versioning/versions)=1", document, XPathConstants.BOOLEAN)) {
                throw new IOException("Structure ou coordonnées des métadonnées Maven inattendues.");
            }
            var lignes = (NodeList) xpath.evaluate("/metadata/versioning/versions/version", document, XPathConstants.NODESET);
            var versions = new LinkedHashSet<String>();
            for (int i = 0; i < lignes.getLength(); i++) {
                Element ligne = (Element) lignes.item(i);
                String version = ligne.getTextContent().strip();
                boolean contientDesElements = ligne.getElementsByTagName("*").getLength() != 0;
                if (version.isEmpty() || version.length() > 255 || contientDesElements) {
                    throw new IOException("Entrée de version Maven invalide.");
                }
                versions.add(version);
            }
            if (versions.isEmpty()) {
                throw new IOException("Liste des versions Maven absente ou vide.");
            }
            return new PageVersions(List.copyOf(versions), false);
        } catch (SAXException | ParserConfigurationException | XPathExpressionException e) {
            throw new IOException("Métadonnées XML Maven invalides.", e);
        }
    }
}
