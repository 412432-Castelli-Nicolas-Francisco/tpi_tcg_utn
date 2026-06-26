package ar.edu.utn.frc.tup.piii.shared.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Metadata de la especificación OpenAPI (Swagger) — entregable obligatorio
 * "especificación de API REST".
 *
 * Documenta el título, versión y el esquema de autenticación Bearer (JWT) para
 * que la UI de Swagger permita probar endpoints protegidos pegando el access
 * token. La spec queda disponible en:
 *   - UI:   http://localhost:8088/swagger-ui/index.html
 *   - JSON: http://localhost:8088/v3/api-docs
 */
@Configuration
public class OpenApiConfig {

    private static final String BEARER_SCHEME = "bearerAuth";

    @Bean
    public OpenAPI codemonOpenAPI() {
        return new OpenAPI()
            .info(new Info()
                .title("Codemon TCG API")
                .description("API REST del juego de cartas coleccionables Codemon TCG "
                    + "(Pokémon TCG set XY1). Autenticación con JWT vía header "
                    + "Authorization: Bearer <accessToken>.")
                .version("1.0.0")
                .contact(new Contact()
                    .name("Equipo Codemon — UTN-FRC Programación III"))
                .license(new License()
                    .name("Uso académico")))
            .addSecurityItem(new SecurityRequirement().addList(BEARER_SCHEME))
            .components(new Components()
                .addSecuritySchemes(BEARER_SCHEME, new SecurityScheme()
                    .name(BEARER_SCHEME)
                    .type(SecurityScheme.Type.HTTP)
                    .scheme("bearer")
                    .bearerFormat("JWT")));
    }
}
