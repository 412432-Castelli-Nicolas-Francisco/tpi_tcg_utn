package ar.edu.utn.frc.tup.piii.configs;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.core.jackson.ModelResolver;
import io.swagger.v3.oas.models.OpenAPI;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

public class SpringDocConfigTest {

    @Test
    void openApi_containsConfiguredInfoAndServer() {
        // Given
        SpringDocConfig config = new SpringDocConfig();
        ReflectionTestUtils.setField(config, "url", "http://localhost:8080");
        ReflectionTestUtils.setField(config, "devName", "Codemon Team");
        ReflectionTestUtils.setField(config, "devEmail", "codemon@utn.edu.ar");

        // When
        OpenAPI openAPI = config.openApi("codemon-api", "Codemon TCG API", "0.0.1-SNAPSHOT");

        // Then
        assertThat(openAPI.getInfo().getTitle()).isEqualTo("codemon-api");
        assertThat(openAPI.getInfo().getDescription()).isEqualTo("Codemon TCG API");
        assertThat(openAPI.getInfo().getVersion()).isEqualTo("0.0.1-SNAPSHOT");
        assertThat(openAPI.getInfo().getContact().getName()).isEqualTo("Codemon Team");
        assertThat(openAPI.getInfo().getContact().getEmail()).isEqualTo("codemon@utn.edu.ar");
        assertThat(openAPI.getServers()).singleElement()
            .satisfies(server -> assertThat(server.getUrl()).isEqualTo("http://localhost:8080"));
    }

    @Test
    void modelResolver_usesProvidedObjectMapper() {
        // Given
        SpringDocConfig config = new SpringDocConfig();
        ObjectMapper objectMapper = new ObjectMapper();

        // When
        ModelResolver resolver = config.modelResolver(objectMapper);

        // Then
        assertThat(resolver).isNotNull();
    }
}
