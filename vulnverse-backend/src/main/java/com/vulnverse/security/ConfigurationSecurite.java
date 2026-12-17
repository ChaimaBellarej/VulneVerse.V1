package com.vulnverse.security;

import com.vulnverse.repository.UtilisateurRepository;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class ConfigurationSecurite {
    @Bean
    BCryptPasswordEncoder encodeur() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager authentification(UtilisateurRepository comptes, BCryptPasswordEncoder encodeur) {
        var fournisseur = new DaoAuthenticationProvider(email -> {
            var compte = comptes.findByEmail(email).orElseThrow(() -> new UsernameNotFoundException("Compte inconnu."));
            return User.withUsername(compte.getId().toString()).password(compte.hashPourAuthentification())
                    .authorities(List.of()).build();
        });
        fournisseur.setPasswordEncoder(encodeur);
        return new ProviderManager(fournisseur);
    }

    @Bean
    HttpSessionSecurityContextRepository contextes() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    HttpSessionCsrfTokenRepository jetons() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    @ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
    SecurityFilterChain filtres(HttpSecurity http, HttpSessionSecurityContextRepository contextes,
                                HttpSessionCsrfTokenRepository jetons,
                                @Value("${vulnverse.frontend.origin}") String origine) throws Exception {
        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(List.of(origine));
        cors.setAllowedMethods(List.of("GET", "POST"));
        cors.setAllowedHeaders(List.of("Content-Type", "X-CSRF-TOKEN"));
        cors.setAllowCredentials(true);
        var origines = new UrlBasedCorsConfigurationSource();
        origines.registerCorsConfiguration("/**", cors);
        return http.cors(c -> c.configurationSource(origines))
                .csrf(c -> c.csrfTokenRepository(jetons))
                .securityContext(c -> c.securityContextRepository(contextes))
                .logout(c -> c.disable())
                .authorizeHttpRequests(a -> a.requestMatchers("/graphql", "/csrf", "/graphiql", "/error").permitAll()
                        .anyRequest().denyAll())
                .build();
    }
}
