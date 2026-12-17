package com.vulnverse.service;

import com.vulnverse.entity.SuggestionCorrection;
import org.apache.maven.artifact.versioning.ComparableVersion;

import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;

final class SmartFixAdvisor {
    private static final Pattern STABLE = Pattern.compile(
            "\\d+(?:\\.\\d+)*(?:[.-](?:ga|final|release|sp\\d+))?", Pattern.CASE_INSENSITIVE);

    private SmartFixAdvisor() {}

    static List<String> selectionner(List<String> versions, String actuelle) {
        var reference = new ComparableVersion(actuelle);
        Comparator<String> ordreMaven = Comparator.comparing(ComparableVersion::new);
        Comparator<String> priorite = Comparator.comparing(v -> !STABLE.matcher(v).matches());
        return versions.stream()
                .filter(v -> new ComparableVersion(v).compareTo(reference) > 0)
                .sorted(priorite.thenComparing(ordreMaven.reversed()).thenComparing(Comparator.naturalOrder()))
                .limit(5)
                .toList();
    }

    static SuggestionCorrection comparer(String version, int actuel, int candidat) {
        var suggestion = new SuggestionCorrection();
        suggestion.setVersionCandidate(version);
        suggestion.setNombreVulnerabilites(candidat);
        suggestion.setDiminutionAvis(actuel - candidat);
        if (candidat == 0) {
            suggestion.setMessage("Aucun avis recensé par OSV.dev pour cette version.");
        } else if (candidat < actuel) {
            suggestion.setMessage("Moins d’avis recensés que pour la version actuelle.");
        } else if (candidat == actuel) {
            suggestion.setMessage("Même nombre d’avis recensés.");
        } else {
            suggestion.setMessage("Davantage d’avis recensés que pour la version actuelle.");
        }
        return suggestion;
    }
}
