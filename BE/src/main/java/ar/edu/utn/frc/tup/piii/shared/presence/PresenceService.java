package ar.edu.utn.frc.tup.piii.shared.presence;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

/**
 * Redis-backed online-presence tracker. Each connect/heartbeat refreshes the
 * {@code {env}:presence:{userId}} key with a {@value PresenceConstants#PRESENCE_TTL_SECONDS}-second TTL;
 * the key auto-expires if the client stops refreshing it.
 */
@Service
@RequiredArgsConstructor
public class PresenceService {

    private final StringRedisTemplate redis;

    @Value("${spring.profiles.active:dev}")
    private String env;

    public void markOnline(Long userId) {
        if (userId == null) return;
        redis.opsForValue().set(key(userId), "1", Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS));
    }

    public void markOffline(Long userId) {
        if (userId == null) return;
        redis.delete(key(userId));
    }

    public boolean isOnline(Long userId) {
        if (userId == null) return false;
        return Boolean.TRUE.equals(redis.hasKey(key(userId)));
    }

    private String key(Long userId) {
        return env + ":presence:" + userId;
    }
}
