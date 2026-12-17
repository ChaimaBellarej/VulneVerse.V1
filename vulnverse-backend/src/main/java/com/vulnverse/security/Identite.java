package com.vulnverse.security;

import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;

public final class Identite {
    private Identite() {}

    public static long id() {
        var authentification = SecurityContextHolder.getContext().getAuthentication();
        if (authentification == null || !authentification.isAuthenticated()
                || !(authentification.getPrincipal() instanceof UserDetails compte)) {
            throw new InsufficientAuthenticationException("Connexion requise.");
        }
        return Long.parseLong(compte.getUsername());
    }
}
