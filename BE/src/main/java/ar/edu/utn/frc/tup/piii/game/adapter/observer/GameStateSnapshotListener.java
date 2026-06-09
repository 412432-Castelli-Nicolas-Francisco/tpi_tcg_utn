package ar.edu.utn.frc.tup.piii.game.adapter.observer;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * Async observer — reserved for secondary snapshot operations (metrics, backup, analytics).
 * The primary snapshot is saved synchronously inside processAction() via SnapshotRepositoryPort.
 * This listener reacts to GameEventApplicationEvent and logs diagnostic info.
 */
@Slf4j
@Component
public class GameStateSnapshotListener {

    @Async
    @EventListener
    public void onGameEvent(GameEventApplicationEvent applicationEvent) {
        // Primary snapshot saved synchronously in GameEngine.processAction().
        // This listener is a hook for future secondary persistence or metrics.
        log.debug("Event dispatched: gameId={} type={}",
            applicationEvent.getGameEvent().getGameId(),
            applicationEvent.getGameEvent().getEventType());
    }
}
