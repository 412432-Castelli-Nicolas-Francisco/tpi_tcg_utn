package ar.edu.utn.frc.tup.piii.shared.seed;

import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.StatObjectArgs;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.util.Optional;

/**
 * Service for uploading card images to MinIO and resolving their public URLs.
 * When codemon.minio.enabled=false the upload is a no-op and the caller should
 * use the original external URL instead.
 */
@Service
@Slf4j
public class MinioService {

    private final Optional<MinioClient> minioClient;
    private final boolean minioEnabled;
    private final String bucket;
    private final String publicUrl;

    /**
     * Constructor injecting optional MinioClient and configuration values.
     *
     * @param minioClient  MinioClient bean (absent when minio disabled)
     * @param minioEnabled feature flag from application config
     * @param bucket       target bucket name
     * @param publicUrl    public base URL used to build image URLs
     */
    public MinioService(Optional<MinioClient> minioClient,
                        @Value("${codemon.minio.enabled:false}") boolean minioEnabled,
                        @Value("${codemon.minio.bucket:codemon-cards}") String bucket,
                        @Value("${codemon.minio.public-url:http://localhost:8088/minio}") String publicUrl) {
        this.minioClient = minioClient;
        this.minioEnabled = minioEnabled;
        this.bucket = bucket;
        this.publicUrl = publicUrl;
    }

    /**
     * Uploads a file to MinIO and returns its public URL.
     * Returns null when MinIO is disabled — the caller must handle this case.
     *
     * @param objectName  object key inside the bucket, e.g. "xy1/small/xy1-1.png"
     * @param data        raw file bytes
     * @param contentType MIME type, e.g. "image/png"
     * @return public URL, or null when minio is disabled
     */
    public String uploadFile(String objectName, byte[] data, String contentType) {
        if (!minioEnabled || minioClient.isEmpty()) {
            log.debug("MinIO disabled — skipping upload for {}", objectName);
            return null;
        }
        try {
            minioClient.get().putObject(
                PutObjectArgs.builder()
                    .bucket(bucket)
                    .object(objectName)
                    .stream(new ByteArrayInputStream(data), data.length, -1)
                    .contentType(contentType)
                    .build()
            );
            return getPublicUrl(objectName);
        } catch (Exception ex) {
            log.error("Failed to upload {} to MinIO: {}", objectName, ex.getMessage());
            return null;
        }
    }

    /**
     * Returns true if the object already exists in MinIO.
     * Used by the seed runner to skip re-downloading images on partial reruns.
     *
     * @param objectName object key inside the bucket
     * @return true if the object exists
     */
    public boolean objectExists(String objectName) {
        if (!minioEnabled || minioClient.isEmpty()) {
            return false;
        }
        try {
            minioClient.get().statObject(
                StatObjectArgs.builder()
                    .bucket(bucket)
                    .object(objectName)
                    .build()
            );
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    /**
     * Builds the public gateway URL for a given object.
     *
     * @param objectName object key inside the bucket
     * @return full public URL
     */
    public String getPublicUrl(String objectName) {
        return publicUrl + "/" + bucket + "/" + objectName;
    }
}
