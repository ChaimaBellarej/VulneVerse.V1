package com.vulnverse.service;

import org.apache.maven.model.Dependency;
import org.apache.maven.model.Model;
import org.apache.maven.model.io.xpp3.MavenXpp3Reader;
import org.springframework.stereotype.Service;

import javax.net.ssl.HttpsURLConnection;
import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import java.io.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;

@Service
public class ResolutionPomService {
    public record EntreePom(String groupId, String artifactId, String version, String source, String origine, String erreur) {}
    public record ResolutionPom(List<EntreePom> dependances, List<String> avertissements) {}
    record Gav(String groupe, String artefact, String version) {
        Gav {
            if (!fixe(groupe) || !groupe.matches("[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*") || !fixe(artefact) || !fixe(version))
                throw new IllegalArgumentException("Coordonnées Maven absentes ou non prises en charge.");
        }
        @Override public String toString() { return groupe + ":" + artefact + ":" + version; }
    }
    record Version(String valeur, String source, String origine) {}
    record Cle(String groupe, String artefact, String type, String classifier) {}
    record Couche(Model modele, String origine) {}
    interface Depot { byte[] lire(Gav gav, long fin) throws IOException; }
    private static final int MAX_XML = 1024 * 1024;
    private static final Pattern PROPRIETE = Pattern.compile("\\$\\{([^{}]+)}");
    private final Depot depot;
    private final Semaphore places = new Semaphore(4);

    public ResolutionPomService() { this(ResolutionPomService::central); }
    ResolutionPomService(Depot depot) { this.depot = depot; }

    private static boolean fixe(String s) {
        return s != null && s.length() <= 255 && s.matches("[A-Za-z0-9_][A-Za-z0-9_.+\\-]*")
            && !s.equals("LATEST") && !s.equals("RELEASE");
    }

    private static byte[] central(Gav g, long fin) throws IOException {
        var url = URI.create("https://repo.maven.apache.org/maven2/" + g.groupe.replace('.', '/') + "/" + g.artefact
            + "/" + g.version + "/" + g.artefact + "-" + g.version + ".pom").toURL();
        var connexion = (HttpsURLConnection) url.openConnection();
        connexion.setInstanceFollowRedirects(false);
        connexion.setConnectTimeout(2500);
        connexion.setReadTimeout(3500);
        try {
            int statut = connexion.getResponseCode();
            if (statut != 200) throw new IOException("HTTP " + statut);
            if (connexion.getContentLengthLong() > MAX_XML) throw new IOException("POM trop volumineux");
            try (var flux = connexion.getInputStream(); var sortie = new ByteArrayOutputStream()) {
                byte[] bloc = new byte[8192];
                int n;
                while ((n = flux.read(bloc)) != -1) {
                    if (sortie.size() + n > MAX_XML || System.nanoTime() > fin) throw new IOException("Limite de lecture atteinte");
                    sortie.write(bloc, 0, n);
                }
                return sortie.toByteArray();
            }
        } finally { connexion.disconnect(); }
    }

    private static Model modele(String xml) {
        if (xml == null || xml.length() > MAX_XML || xml.getBytes(StandardCharsets.UTF_8).length > MAX_XML)
            throw new IllegalArgumentException("Le POM doit faire au maximum 1 Mo.");
        try {
            var factory = XMLInputFactory.newFactory();
            factory.setProperty(XMLInputFactory.SUPPORT_DTD, false);
            factory.setProperty(XMLInputFactory.IS_SUPPORTING_EXTERNAL_ENTITIES, false);
            factory.setXMLResolver((a,b,c,d) -> { throw new javax.xml.stream.XMLStreamException("Référence externe refusée"); });
            var lecteur = factory.createXMLStreamReader(new StringReader(xml));
            int profondeur = 0, elements = 0;
            while (lecteur.hasNext()) {
                int evt = lecteur.next();
                if (evt == XMLStreamConstants.DTD || evt == XMLStreamConstants.ENTITY_REFERENCE)
                    throw new IllegalArgumentException("Les DTD et entités XML sont interdites.");
                if (evt == XMLStreamConstants.START_ELEMENT) {
                    if ((elements == 0 && !"project".equals(lecteur.getLocalName())) || ++profondeur > 64 || ++elements > 35000)
                        throw new IllegalArgumentException("Structure du POM non prise en charge.");
                } else if (evt == XMLStreamConstants.END_ELEMENT) profondeur--;
            }
            lecteur.close();
            return new MavenXpp3Reader().read(new StringReader(xml), false);
        } catch (IllegalArgumentException e) { throw e; }
        catch (Exception e) { throw new IllegalArgumentException("Le XML du POM est invalide."); }
    }

    public ResolutionPom resoudre(String xml) {
        if (!places.tryAcquire()) throw new IllegalArgumentException("Résolution occupée, réessayez dans un instant.");
        try {
            Model racine = modele(xml);
            if (racine.getDependencies().size() > 512) throw new IllegalArgumentException("Maximum de 512 dépendances directes.");
            var lecture = new Lecture();
            var contexte = lecture.contexte(racine, "pom.xml", 0);
            var resultat = new ArrayList<EntreePom>();
            for (Dependency dep : racine.getDependencies()) resultat.add(contexte.resoudre(dep));
            return new ResolutionPom(resultat, List.copyOf(lecture.notes));
        } finally { places.release(); }
    }

    // Per-request caches contain only POM metadata. Neither settings.xml nor the local repository is consulted.
    private final class Lecture {
        final long fin = System.nanoTime() + Duration.ofSeconds(40).toNanos();
        final Map<Gav, Model> modeles = new HashMap<>();
        final Map<Gav, String> erreurs = new HashMap<>();
        final Map<Gav, Contexte> boms = new HashMap<>();
        final Set<String> notes = new LinkedHashSet<>();
        int octets, operations;
        void limite(int profondeur) {
            if (profondeur > 12 || ++operations > 150000 || System.nanoTime() > fin)
                throw new IllegalArgumentException("Limite de résolution des métadonnées atteinte.");
        }
        Model charger(Gav gav) {
            if (erreurs.containsKey(gav)) throw new IllegalArgumentException(erreurs.get(gav));
            if (modeles.containsKey(gav)) return modeles.get(gav);
            if (modeles.size() + erreurs.size() >= 120) throw new IllegalArgumentException("Limite de 120 POM distants atteinte.");
            try {
                byte[] contenu = depot.lire(gav, fin);
                if ((octets += contenu.length) > 8 * MAX_XML) throw new IOException("Volume maximal atteint");
                Model m = modele(new String(contenu, StandardCharsets.UTF_8));
                modeles.put(gav, m);
                return m;
            } catch (IOException | IllegalArgumentException e) {
                String message = "Métadonnées indisponibles pour " + gav + " (" + e.getMessage() + ").";
                erreurs.put(gav, message);
                throw new IllegalArgumentException(message);
            }
        }
        Contexte contexte(Model m, String origine, int profondeur) {
            limite(profondeur);
            var couches = new ArrayList<Couche>();
            String incomplet = null;
            try {
                while (true) {
                    if (!couches.isEmpty()) limite(profondeur + couches.size());
                    couches.add(new Couche(m, origine));
                    var p = m.getParent();
                    if (p == null) break;
                    var gav = new Gav(p.getGroupId(), p.getArtifactId(), p.getVersion());
                    origine = gav.toString();
                    m = charger(gav);
                }
            } catch (IllegalArgumentException e) { incomplet = e.getMessage(); notes.add(incomplet); }
            return new Contexte(this, couches, incomplet);
        }
    }

    private static final class Contexte {
        final Lecture lecture;
        final List<Couche> couches;
        final String incomplet;
        final Properties proprietes = new Properties();
        final Map<Cle, Version> gestion = new LinkedHashMap<>();
        final List<Dependency> imports = new ArrayList<>();
        final Map<Cle, Version> cache = new HashMap<>();

        Contexte(Lecture lecture, List<Couche> couches, String incomplet) {
            this.lecture = lecture;
            this.couches = couches;
            this.incomplet = incomplet;
            for (Couche c : couches.reversed()) proprietes.putAll(c.modele.getProperties());
            Model m = couches.getFirst().modele;
            var p = m.getParent();
            for (String prefix : List.of("project.", "pom.")) {
                definir(prefix + "groupId", m.getGroupId() != null ? m.getGroupId() : p == null ? null : p.getGroupId());
                definir(prefix + "artifactId", m.getArtifactId());
                definir(prefix + "version", m.getVersion() != null ? m.getVersion() : p == null ? null : p.getVersion());
                if (p != null) {
                    definir(prefix + "parent.groupId", p.getGroupId());
                    definir(prefix + "parent.artifactId", p.getArtifactId());
                    definir(prefix + "parent.version", p.getVersion());
                }
            }
            Set<Cle> vues = new HashSet<>();
            for (Couche c : couches) {
                var dm = c.modele.getDependencyManagement();
                if (dm == null) continue;
                for (var d : dm.getDependencies()) {
                    var cle = cle(d);
                    if (!vues.add(cle)) continue;
                    if ("import".equals(valeur(d.getScope())) && "pom".equals(cle.type)) imports.add(d);
                    else gestion.put(cle, new Version(valeur(d.getVersion()), c == couches.getFirst() ? "dependencyManagement" : "parent", c.origine));
                }
            }
        }
        void definir(String nom, String v) { if (v != null) proprietes.setProperty(nom, v); }
        String valeur(String s) {
            if (s == null || s.length() > 1024) return null;
            for (int i = 0; i < 12 && s.contains("${"); i++) {
                var matcher = PROPRIETE.matcher(s);
                StringBuilder out = new StringBuilder();
                while (matcher.find()) {
                    String v = proprietes.getProperty(matcher.group(1));
                    if (v == null || v.length() > 1024) return null;
                    matcher.appendReplacement(out, java.util.regex.Matcher.quoteReplacement(v));
                    if (out.length() > 1024) return null;
                }
                s = matcher.appendTail(out).toString();
            }
            return s.contains("${") ? null : s;
        }
        Cle cle(Dependency d) {
            return new Cle(valeur(d.getGroupId()), valeur(d.getArtifactId()), valeur(d.getType()), valeur(d.getClassifier()));
        }
        Version chercher(Cle cle, int profondeur) {
            lecture.limite(profondeur);
            if (gestion.containsKey(cle)) return gestion.get(cle);
            if (incomplet != null) throw new IllegalArgumentException(incomplet);
            if (cache.containsKey(cle)) return cache.get(cle);
            for (Dependency d : imports) {
                Gav gav = new Gav(valeur(d.getGroupId()), valeur(d.getArtifactId()), valeur(d.getVersion()));
                var bom = lecture.boms.computeIfAbsent(gav, k -> lecture.contexte(lecture.charger(k), k.toString(), profondeur + 1));
                Version v = bom.chercher(cle, profondeur + 1);
                if (v != null) {
                    var trouvee = new Version(v.valeur, "bom", v.origine);
                    cache.put(cle, trouvee);
                    return trouvee;
                }
            }
            cache.put(cle, null);
            return null;
        }
        EntreePom resoudre(Dependency d) {
            Cle cle = cle(d);
            try {
                if (!fixe(cle.groupe) || !fixe(cle.artefact) || cle.type == null || (d.getClassifier() != null && cle.classifier == null))
                    throw new IllegalArgumentException("Coordonnées ou propriété Maven non résolues.");
                Version v = null;
                for (Couche c : couches) {
                    Dependency declaration = c == couches.getFirst() ? d : c.modele.getDependencies().stream().filter(x -> cle(x).equals(cle)).findFirst().orElse(null);
                    if (declaration != null && declaration.getVersion() != null) {
                        String raw = declaration.getVersion();
                        v = new Version(valeur(raw), c != couches.getFirst() ? "parent" : raw.contains("${") ? "property" : "declared", c.origine);
                        break;
                    }
                }
                if (v == null) {
                    if (incomplet != null) throw new IllegalArgumentException(incomplet);
                    v = chercher(cle, 0);
                }
                if (v == null || !fixe(v.valeur)) throw new IllegalArgumentException("Aucune version Maven précise déterminée pour cette dépendance.");
                return new EntreePom(cle.groupe, cle.artefact, v.valeur, v.source, v.origine, null);
            } catch (IllegalArgumentException e) {
                return new EntreePom(cle.groupe, cle.artefact, null, null, null, e.getMessage());
            }
        }
    }
}
