package ar.edu.utn.frc.tup.piii.lobby.dto;

import java.util.Objects;

public record MatchmakingEventResponse<T>(
    MatchmakingEventType eventType,
    String timestamp,
    T payload
) {
    public MatchmakingEventResponse {
        Objects.requireNonNull(eventType, "eventType is required");
        if (timestamp == null || timestamp.isBlank()) {
            throw new IllegalArgumentException("timestamp is required");
        }
        Objects.requireNonNull(payload, "payload is required");
    }
}
