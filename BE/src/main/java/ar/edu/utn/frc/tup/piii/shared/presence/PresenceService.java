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
import java.util.Set;

/**
 * Redis-backed presence tracker con dos namespaces de clave, con propósitos distintos:
 *
 * <ul>
 *   <li><b>{@code {env}:presence:{userId}}</b> — marcador de "conectado" usado por el juego
 *       (ventana de reconexión, ver {@link PresenceConstants#PRESENCE_TTL_SECONDS}) y por el
 *       módulo de amigos (estado online). Solo importa su <b>existencia</b>, no su valor.</li>
 *   <li><b>{@code {env}:hbstate:{userId}}</b> — estado de presencia para el dashboard,
 *       reportado por el heartbeat del frontend: {@code active} / {@code away} / {@code in_game}.
 *       Es la única fuente de las métricas, así que online/ausente/en-partida quedan disjuntos
 *       y no se contaminan con los writers del juego/amigos.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class PresenceService {

    private final StringRedisTemplate redis;

    @Value("${spring.profiles.active:dev}")
    private String env;

    private static final Set<String> VALID_STATES =
            Set.of(PresenceConstants.STATE_ACTIVE, PresenceConstants.STATE_AWAY, PresenceConstants.STATE_IN_GAME);

    // ── Marcador de conexión (juego / amigos) ──────────────────────────────

    public void markOnline(Long userId) {
        if (userId == null) return;
        redis.opsForValue().set(presenceKey(userId), "1", Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS));
    }

    public void markOffline(Long userId) {
        if (userId == null) return;
        redis.delete(presenceKey(userId));
    }

    public boolean isOnline(Long userId) {
        if (userId == null) return false;
        return Boolean.TRUE.equals(redis.hasKey(presenceKey(userId)));
    }

    // ── Estado de heartbeat para el dashboard ──────────────────────────────

    /**
     * Registra el estado de presencia reportado por el heartbeat del frontend y renueva el TTL.
     *
     * @param state {@code active} / {@code away} / {@code in_game}; cualquier otro se trata como {@code active}.
     */
    public void recordHeartbeat(Long userId, String state) {
        if (userId == null) return;
        String value = state != null && VALID_STATES.contains(state) ? state : PresenceConstants.STATE_ACTIVE;
        redis.opsForValue().set(hbKey(userId), value, Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS));
    }

    /**
     * Cuenta cuántos usuarios reportaron el estado pedido en su último heartbeat. Usa {@code SCAN}
     * (no {@code KEYS}) para no bloquear Redis, y un único {@code MGET} para leer los valores.
     */
    public long countHeartbeatState(String... states) {
        Set<String> wanted = Set.of(states);
        List<String> keys = new ArrayList<>();
        ScanOptions options = ScanOptions.scanOptions().match(env + ":hbstate:*").count(500).build();
        try (Cursor<String> cursor = redis.scan(options)) {
            while (cursor.hasNext()) {
                keys.add(cursor.next());
            }
        }
        if (keys.isEmpty()) return 0;
        List<String> values = redis.opsForValue().multiGet(keys);
        if (values == null) return 0;
        return values.stream().filter(wanted::contains).count();
    }

    private String presenceKey(Long userId) {
        return env + ":presence:" + userId;
    }

    /**
     * Lee el último heartbeat registrado para un usuario.
     *
     * @return {@code "active"}, {@code "away"}, {@code "in_game"}, o {@code "active"} si no existe.
     */
    public String getHeartbeatState(Long userId) {
        if (userId == null) return PresenceConstants.STATE_ACTIVE;
        String val = redis.opsForValue().get(hbKey(userId));
        return val != null ? val : PresenceConstants.STATE_ACTIVE;
    }

    private String hbKey(Long userId) {
        return env + ":hbstate:" + userId;
    }
}
