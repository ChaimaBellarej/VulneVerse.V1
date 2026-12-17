package com.vulnverse.web;

import com.vulnverse.entity.Utilisateur;
import com.vulnverse.repository.UtilisateurRepository;
import com.vulnverse.security.Identite;
import graphql.GraphQLError;
import graphql.GraphqlErrorBuilder;
import graphql.schema.DataFetchingEnvironment;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.graphql.data.method.annotation.*;
import org.springframework.graphql.execution.ErrorType;
import org.springframework.security.authentication.*;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;

@RestController
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
public class SessionController {
    private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");
    private final UtilisateurRepository comptes;
    private final BCryptPasswordEncoder encodeur;
    private final AuthenticationManager authentification;
    private final HttpSessionSecurityContextRepository contextes;
    private final HttpSessionCsrfTokenRepository jetons;
    private final HttpServletRequest requete;
    private final HttpServletResponse reponse;

    public SessionController(UtilisateurRepository comptes, BCryptPasswordEncoder encodeur,
                             AuthenticationManager authentification, HttpSessionSecurityContextRepository contextes,
                             HttpSessionCsrfTokenRepository jetons, HttpServletRequest requete, HttpServletResponse reponse) {
        this.comptes = comptes;
        this.encodeur = encodeur;
        this.authentification = authentification;
        this.contextes = contextes;
        this.jetons = jetons;
        this.requete = requete;
        this.reponse = reponse;
    }

    @GetMapping("/csrf")
    public CsrfToken csrf(CsrfToken jeton) {
        return jeton;
    }

    @MutationMapping
    public Utilisateur inscrire(@Argument String nom, @Argument String email, @Argument String motDePasse) {
        String adresse = email.strip().toLowerCase(Locale.ROOT);
        nom = nom.strip();
        if (nom.isEmpty() || nom.length() > 255 || adresse.length() > 255 || !EMAIL.matcher(adresse).matches()) {
            throw new IllegalArgumentException("Nom ou email invalide.");
        }
        if (motDePasse.isBlank() || motDePasse.length() < 12 || motDePasse.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Le mot de passe doit compter au moins 12 caractères et au plus 72 octets.");
        }
        if (comptes.existsByEmail(adresse)) {
            throw new IllegalArgumentException("Email indisponible.");
        }
        try {
            return comptes.saveAndFlush(new Utilisateur(nom, adresse, encodeur.encode(motDePasse)));
        } catch (DataIntegrityViolationException e) {
            if (comptes.existsByEmail(adresse)) {
                throw new IllegalArgumentException("Email indisponible.");
            }
            throw e;
        }
    }

    @MutationMapping
    public Utilisateur connecter(@Argument String email, @Argument String motDePasse) {
        if (motDePasse.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadCredentialsException("Identifiants invalides.");
        }
        var auth = authentification.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(
                email.strip().toLowerCase(Locale.ROOT), motDePasse));
        new ChangeSessionIdAuthenticationStrategy().onAuthentication(auth, requete, reponse);
        jetons.saveToken(null, requete, reponse);
        var contexte = SecurityContextHolder.createEmptyContext();
        contexte.setAuthentication(auth);
        SecurityContextHolder.setContext(contexte);
        contextes.saveContext(contexte, requete, reponse);
        return monProfil();
    }

    @QueryMapping
    public Utilisateur monProfil() {
        return comptes.findById(Identite.id()).orElseThrow(() -> new BadCredentialsException("Session invalide."));
    }

    @MutationMapping
    public boolean deconnecter() {
        Identite.id();
        new SecurityContextLogoutHandler().logout(requete, reponse, SecurityContextHolder.getContext().getAuthentication());
        return true;
    }

    @GraphQlExceptionHandler
    public GraphQLError authentification(AuthenticationException e, DataFetchingEnvironment env) {
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.UNAUTHORIZED).message("Authentification requise ou identifiants invalides.").build();
    }

    @GraphQlExceptionHandler
    public GraphQLError validation(IllegalArgumentException e, DataFetchingEnvironment env) {
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.BAD_REQUEST).message(e.getMessage()).build();
    }
}
