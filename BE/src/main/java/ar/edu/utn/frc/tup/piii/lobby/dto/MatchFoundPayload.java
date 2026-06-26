package ar.edu.utn.frc.tup.piii.lobby.dto;

import java.util.Objects;

public record MatchFoundPayload(
    Long gameId,
    MatchOpponentPayload opponent
) {
    public MatchFoundPayload {
        Objects.requireNonNull(gameId, "gameId is required");
        Objects.requireNonNull(opponent, "opponent is required");
    }
}
