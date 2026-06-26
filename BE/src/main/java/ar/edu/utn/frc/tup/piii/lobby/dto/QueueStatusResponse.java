package ar.edu.utn.frc.tup.piii.lobby.dto;

import ar.edu.utn.frc.tup.piii.game.progression.ProgressionCalculator;

import java.util.Objects;

public record QueueStatusResponse(
    boolean queued,
    int position,
    int secondsWaiting,
    Long gameId,
    boolean matched,
    String opponentUsername,
    Integer opponentRating,
    String opponentLeague
) {
    public QueueStatusResponse {
        if (position < 0) {
            throw new IllegalArgumentException("position must be non-negative");
        }
        if (secondsWaiting < 0) {
            throw new IllegalArgumentException("secondsWaiting must be non-negative");
        }
        if (opponentRating != null && opponentRating < 0) {
            throw new IllegalArgumentException("opponentRating must be non-negative");
        }
        if (matched) {
            Objects.requireNonNull(gameId, "gameId is required when matched");
            if (opponentUsername == null || opponentUsername.isBlank()) {
                throw new IllegalArgumentException("opponentUsername is required when matched");
            }
            Objects.requireNonNull(opponentRating, "opponentRating is required when matched");
            if (opponentLeague == null || opponentLeague.isBlank()) {
                throw new IllegalArgumentException("opponentLeague is required when matched");
            }
            String expectedLeague = ProgressionCalculator.leagueFor(opponentRating);
            if (!expectedLeague.equals(opponentLeague)) {
                throw new IllegalArgumentException("opponentLeague must match opponentRating");
            }
        }
    }

    public static QueueStatusResponse queued(int position, int secondsWaiting) {
        return new QueueStatusResponse(true, position, secondsWaiting, null, false, null, null, null);
    }

    public static QueueStatusResponse matched(
        Long gameId,
        String opponentUsername,
        int opponentRating
    ) {
        return new QueueStatusResponse(
            false, 0, 0, gameId, true,
            opponentUsername, opponentRating, ProgressionCalculator.leagueFor(opponentRating)
        );
    }

    public static QueueStatusResponse idle() {
        return new QueueStatusResponse(false, 0, 0, null, false, null, null, null);
    }
}
