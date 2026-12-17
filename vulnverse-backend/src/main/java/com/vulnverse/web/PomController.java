package com.vulnverse.web;

import com.vulnverse.security.Identite;
import com.vulnverse.service.ResolutionPomService;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.stereotype.Controller;
import graphql.GraphQLError;
import graphql.GraphqlErrorBuilder;
import graphql.schema.DataFetchingEnvironment;
import org.springframework.graphql.data.method.annotation.GraphQlExceptionHandler;
import org.springframework.graphql.execution.ErrorType;
import org.springframework.security.core.AuthenticationException;

@Controller
public class PomController {
    private final ResolutionPomService service;
    public PomController(ResolutionPomService service) { this.service = service; }

    @GraphQlExceptionHandler
    public GraphQLError session(AuthenticationException e, DataFetchingEnvironment env) {
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.UNAUTHORIZED).message("Connexion requise.").build();
    }

    @GraphQlExceptionHandler
    public GraphQLError invalide(IllegalArgumentException e, DataFetchingEnvironment env) {
        return GraphqlErrorBuilder.newError(env).errorType(ErrorType.BAD_REQUEST).message(e.getMessage()).build();
    }

    @QueryMapping
    public ResolutionPomService.ResolutionPom resoudrePom(@Argument String contenu) {
        Identite.id();
        return service.resoudre(contenu);
    }
}
