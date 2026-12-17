package com.vulnverse.service;

import org.junit.jupiter.api.Test;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;

class ResolutionPomTest {
    static String dep(String artifact, String version) {
        return "<dependency><groupId>fr.test</groupId><artifactId>"+artifact+"</artifactId>"+version+"</dependency>";
    }
    static String pom(String header, String deps) {
        return "<project><modelVersion>4.0.0</modelVersion>"+header+"<groupId>fr.test</groupId><artifactId>app</artifactId><version>1</version><dependencies>"+deps+"</dependencies></project>";
    }
    static String gestion(String contenu) {
        return "<dependencyManagement><dependencies>"+contenu+"</dependencies></dependencyManagement>";
    }
    static final String PARENT="<parent><groupId>fr.test</groupId><artifactId>parent</artifactId><version>1</version><relativePath/></parent>";
    static final String BOM=dep("versions","<version>1</version><type>pom</type><scope>import</scope>");
    static final String PROPRIETE="<properties><lib.version>2.3</lib.version></properties>";
    static final String MANAGED=gestion(dep("lib","<version>${lib.version}</version>"));
    final ResolutionPomService local=new ResolutionPomService((g,f)->{throw new AssertionError("Lecture distante inattendue");});

    @Test void declarationEtGestionLocale() {
        var deps=local.resoudre(pom(PROPRIETE+MANAGED,dep("a","<version>1.1</version>")+dep("b","<version>${lib.version}</version>")+dep("lib","")+dep("inconnue",""))).dependances();
        assertEquals("declared",deps.get(0).source());
        assertEquals("2.3",deps.get(1).version());
        assertEquals("dependencyManagement",deps.get(2).source());
        assertNull(deps.get(3).version());
        assertNotNull(deps.get(3).erreur());
    }
    @Test void heritageEtSurchargeDePropriete() {
        var service=new ResolutionPomService((gav,fin)->pom(PROPRIETE+MANAGED,"").getBytes(StandardCharsets.UTF_8));
        var dep=service.resoudre(pom(PARENT+"<properties><lib.version>3.4</lib.version></properties>",dep("lib",""))).dependances().getFirst();
        assertEquals("3.4",dep.version());
        assertEquals("parent",dep.source());
    }
    @Test void bomImporteAvecSonPropreContexte() {
        var service=new ResolutionPomService((gav,fin)->pom(PROPRIETE+MANAGED,dep("transitive","<version>9</version>")).getBytes(StandardCharsets.UTF_8));
        var deps=service.resoudre(pom(gestion(BOM)+"<properties><lib.version>7</lib.version></properties>",dep("lib",""))).dependances();
        assertEquals(1,deps.size());
        assertEquals("bom",deps.getFirst().source());
        assertEquals("2.3",deps.getFirst().version());
    }
    @Test void parentAbsentOuErreurReseau() {
        for(String message : java.util.List.of("HTTP 404","Délai dépassé")) {
            var service=new ResolutionPomService((gav,fin)->{throw new IOException(message);});
            var r=service.resoudre(pom(PARENT,dep("lib","")+dep("direct","<version>1.1</version>")));
            assertNull(r.dependances().getFirst().version());
            assertTrue(r.dependances().getFirst().erreur().contains(message));
            assertEquals("1.1",r.dependances().getLast().version());
        }
    }
    @Test void refuseDtdEtXmlInvalide() {
        for(String xml:java.util.List.of("<!DOCTYPE project><project/>","<project>","<autre/>"))
            assertThrows(IllegalArgumentException.class,()->local.resoudre(xml));
    }
    @Test void sourcesNonAutoriseesIgnorees() {
        var resultat=local.resoudre(pom("<repositories><repository><id>autre</id><url>https://example.invalid</url></repository></repositories>",dep("lib","")));
        assertNull(resultat.dependances().getFirst().version());
    }
}
