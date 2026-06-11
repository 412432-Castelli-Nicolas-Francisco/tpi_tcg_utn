package ar.edu.utn.frc.tup.piii.shared.presence;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * Redis-backed online-presence tracker. Each connect/heartbeat refreshes the
 * {@code {env}:presence:{userId}} key with a {@value PresenceConstants#PRESENCE_TTL_SECONDS}-second TTL;
 * the key auto-expires if the client stops refreshing it.
 *
 * <p>El <b>valor</b> de la clave representa el estado de presencia
 * ({@link PresenceConstants#STATE_ACTIVE} / {@link PresenceConstants#STATE_AWAY}),
 * alimentado por el heartbeat del frontend. Los consumidores que solo necesitan saber si el
 * usuario está presente (p. ej. el módulo de amigos) chequean únicamente la existencia de la clave.
 */
@Service
@RequiredArgsConstructor
public class PresenceService {

    private final StringRedisTemplate redis;

    @Value("${spring.profiles.active:dev}")
    private String env;

    public void markOnline(Long userId) {
        markPresent(userId, PresenceConstants.STATE_ACTIVE);
    }

    /**
     * Refresca la clave de presencia del usuario con el estado dado y renueva el TTL.
     *
     * @param state {@link PresenceConstants#STATE_ACTIVE} o {@link PresenceConstants#STATE_AWAY}
     */
    public void markPresent(Long userId, String state) {
        if (userId == null) return;
        String value = PresenceConstants.STATE_AWAY.equals(state)
                ? PresenceConstants.STATE_AWAY
                : PresenceConstants.STATE_ACTIVE;
        redis.opsForValue().set(key(userId), value, Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS));
    }

    public void markOffline(Long userId) {
        if (userId == null) return;
        redis.delete(key(userId));
    }

    public boolean isOnline(Long userId) {
        if (userId == null) return false;
        return Boolean.TRUE.equals(redis.hasKey(key(userId)));
    }

    /**
     * Cuenta cuántas claves de presencia tienen el estado pedido. Usa {@code SCAN} (no
     * {@code KEYS}) para no bloquear Redis, y un único {@code MGET} para leer los valores.
     */
    public long countByState(String state) {
        List<String> keys = new ArrayList<>();
        ScanOptions options = ScanOptions.scanOptions().match(env + ":presence:*").count(500).build();
        try (Cursor<String> cursor = redis.scan(options)) {
            while (cursor.hasNext()) {
                keys.add(cursor.next());
            }
        }
        if (keys.isEmpty()) return 0;
        List<String> values = redis.opsForValue().multiGet(keys);
        if (values == null) return 0;
        return values.stream().filter(state::equals).count();
    }

    private String key(Long userId) {
        return env + ":presence:" + userId;
    }
}
