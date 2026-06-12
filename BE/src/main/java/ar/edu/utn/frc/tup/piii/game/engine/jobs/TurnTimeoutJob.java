package ar.edu.utn.frc.tup.piii.game.engine.jobs;

import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Polls the games table every few seconds and force-ends turns whose
 * deadline (next_timeout_at) has passed. The heavy lifting (lock, query,
 * force-END_TURN) lives in {@link GameEngine#processTurnTimeouts()} —
 * this class is only the scheduling adapter.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class TurnTimeoutJob {

    private final GameEngine gameEngine;

    @Scheduled(fixedRate = 5_000L)
    public void tick() {
        try {
            gameEngine.processTurnTimeouts();
        } catch (RuntimeException ex) {
            log.error("TurnTimeoutJob tick failed", ex);
        }
    }
}
