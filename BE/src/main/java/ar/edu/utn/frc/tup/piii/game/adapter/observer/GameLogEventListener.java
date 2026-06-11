package ar.edu.utn.frc.tup.piii.game.adapter.observer;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.persistence.GameEventLogRepository;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameEventLog;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Async observer — persists each GameEvent as an immutable log entry in game_events.
 * Does NOT affect game state; purely for auditing and event replay.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GameLogEventListener {

    private final GameEventLogRepository gameEventLogRepository;
    private final ObjectMapper objectMapper;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onGameEvent(GameEventApplicationEvent applicationEvent) {
        GameEvent event = applicationEvent.getGameEvent();
        try {
            String payloadJson = objectMapper.writeValueAsString(event.getPayload());
            GameEventLog logEntry = GameEventLog.builder()
                .gameId(event.getGameId())
                .eventType(event.getEventType())
                .payload(payloadJson)
                .build();
            gameEventLogRepository.saveAndFlush(logEntry);
        } catch (JsonProcessingException e) {
            log.warn("Could not serialize payload for event {} game {}: {}",
                event.getEventType(), event.getGameId(), e.getMessage());
        } catch (Exception e) {
            log.error("Failed to persist game event {} for game {}: {}",
                event.getEventType(), event.getGameId(), e.getMessage(), e);
        }
    }
}
