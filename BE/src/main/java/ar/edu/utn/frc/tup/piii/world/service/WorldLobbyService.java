package ar.edu.utn.frc.tup.piii.world.service;

import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Rastrea jugadores activos por lobby usando TTL basado en la última posición recibida.
 * Un jugador se considera activo si envió posición en los últimos 10 segundos.
 */
@Service
public class WorldLobbyService {

    /** Capacidad máxima por lobby. Si no figura, es ilimitado (Integer.MAX_VALUE). */
    private static final Map<String, Integer> LOBBY_CAPACITY = Map.of(
            "base", 10
    );

    private static final long TTL_MS = 10_000;

    /** lobbyId → { username → lastSeenMs } */
    private final Map<String, Map<String, Long>> activePlayers = new ConcurrentHashMap<>();

    public void heartbeat(String lobbyId, String username) {
        activePlayers
                .computeIfAbsent(lobbyId, k -> new ConcurrentHashMap<>())
                .put(username, System.currentTimeMillis());
    }

    public int activeCount(String lobbyId) {
        Map<String, Long> players = activePlayers.get(lobbyId);
        if (players == null) return 0;
        long cutoff = System.currentTimeMillis() - TTL_MS;
        players.entrySet().removeIf(e -> e.getValue() < cutoff);
        return players.size();
    }

    public int maxCapacity(String lobbyId) {
        return LOBBY_CAPACITY.getOrDefault(lobbyId, Integer.MAX_VALUE);
    }

    public boolean isFull(String lobbyId, String requestingUsername) {
        int max = maxCapacity(lobbyId);
        if (max == Integer.MAX_VALUE) return false;
        Map<String, Long> players = activePlayers.get(lobbyId);
        if (players == null) return false;
        long cutoff = System.currentTimeMillis() - TTL_MS;
        players.entrySet().removeIf(e -> e.getValue() < cutoff);
        // Si el usuario ya está dentro, no cuenta como nuevo
        if (players.containsKey(requestingUsername)) return false;
        return players.size() >= max;
    }

    public Set<String> activePlayers(String lobbyId) {
        Map<String, Long> players = activePlayers.get(lobbyId);
        if (players == null) return Set.of();
        long cutoff = System.currentTimeMillis() - TTL_MS;
        players.entrySet().removeIf(e -> e.getValue() < cutoff);
        return players.keySet();
    }
}
