package ar.edu.utn.frc.tup.piii.lobby.dto;

import ar.edu.utn.frc.tup.piii.game.progression.ProgressionCalculator;

import java.util.Objects;

public record MatchOpponentPayload(
    Long userId,
    String username,
    int rating,
    String league
) {
    public MatchOpponentPayload {
        Objects.requireNonNull(userId, "userId is required");
        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException("username is required");
        }
        if (rating < 0) {
            throw new IllegalArgumentException("rating must be non-negative");
        }
        if (league == null || league.isBlank()) {
            throw new IllegalArgumentException("league is required");
        }
        String expectedLeague = ProgressionCalculator.leagueFor(rating);
        if (!expectedLeague.equals(league)) {
            throw new IllegalArgumentException("league must match rating");
        }
    }

    public static MatchOpponentPayload from(Long userId, String username, int rating) {
        return new MatchOpponentPayload(
            userId,
            username,
            rating,
            ProgressionCalculator.leagueFor(rating)
        );
    }
}
