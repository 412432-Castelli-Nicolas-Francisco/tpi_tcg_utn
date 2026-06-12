package ar.edu.utn.frc.tup.piii.game.engine.jobs;

import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Closes games that were created but never reached DRAW_PHASE
 * (user clicked "play", left the SETUP screen, never confirmed).
 *
 * Without this, every abandoned setup leaves a row in {@code games} with
 * {@code status = 'ACTIVE'} and {@code current_turn_player_id = null}. The
 * regular {@link TurnTimeoutJob} cannot touch them because it explicitly
 * skips rows without a current player. Over time these accumulate (62 rows
 * for a single user in the incident we investigated) and the bot async +
 * STATE_SYNC machinery keeps trying to operate on them.
 *
 * Runs every minute — generous compared to {@link TurnTimeoutJob}'s 5s
 * cadence because the grace window is 30 minutes anyway.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SetupAbandonCleanupJob {

    private final GameEngine gameEngine;

    @Scheduled(fixedRate = 60_000L)
    public void tick() {
        try {
            gameEngine.cleanupAbandonedSetupGames();
        } catch (RuntimeException ex) {
            log.error("SetupAbandonCleanupJob tick failed", ex);
        }
    }
}
