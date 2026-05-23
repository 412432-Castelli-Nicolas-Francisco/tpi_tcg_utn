package ar.edu.utn.frc.tup.piii.shared.config;

import io.minio.MinioClient;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Creates a MinioClient bean only when codemon.minio.enabled=true.
 * When disabled (default in dev), CardSeedRunner falls back to external image URLs.
 */
@Configuration
@Slf4j
public class MinioConfig {

    /**
     * Builds and returns a configured MinioClient.
     *
     * @param endpoint  MinIO server URL
     * @param accessKey MinIO access key
     * @param secretKey MinIO secret key
     * @return configured MinioClient
     */
    @Bean
    @ConditionalOnProperty(name = "codemon.minio.enabled", havingValue = "true")
    public MinioClient minioClient(
            @Value("${codemon.minio.endpoint}") String endpoint,
            @Value("${codemon.minio.access-key}") String accessKey,
            @Value("${codemon.minio.secret-key}") String secretKey) {
        log.info("MinIO client enabled — endpoint: {}", endpoint);
        return MinioClient.builder()
            .endpoint(endpoint)
            .credentials(accessKey, secretKey)
            .build();
    }
}
