package ar.edu.utn.frc.tup.piii.game.engine.port;

import ar.edu.utn.frc.tup.piii.game.progression.PlayerMatchResult;

import java.util.Map;

public interface MatchClosurePort {

    /**
     * Closes a match: marks the row as FINISHED, sets the winner, persists the
     * reason, clears transient state (timeout deadlines, disconnect markers),
     * updates win/loss counters, distributes rewards.
     *
     * @param endReason canonical reason from the engine (PRIZES, KO_NO_BASIC,
     *                  DECK_OUT, CONCEDE, TIMEOUT_ABANDONED, ABANDONED_SETUP,
     *                  RECONNECT_EXPIRED, …). May be null only as a last-resort
     *                  fallback; implementations should default to "UNKNOWN".
     */
    Map<Long, PlayerMatchResult> closeMatch(
        Long gameId,
        Long winnerId,
        Long loserId,
        String matchType,
        boolean suddenDeath,
        String endReason,
        Map<Long, Integer> koExperienceByPlayerId
    );
}
