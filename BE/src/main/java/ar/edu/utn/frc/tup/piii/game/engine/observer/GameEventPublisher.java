package ar.edu.utn.frc.tup.piii.game.engine.observer;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.port.EventPublisherPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/**
 * Adapter — Spring @Component, implements EventPublisherPort.
 * Lives in game/engine/observer (adapter sublayer per PLAN_MOTOR_JUEGO_3.md section 3).
 *
 * Responsibilities:
 *   1. Publish GameEvent via STOMP (private to owner or public to both players).
 *   2. Fire a Spring ApplicationEvent so async listeners (GameLogEventListener) can react.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GameEventPublisher implements EventPublisherPort {

    private final SimpMessagingTemplate messagingTemplate;
    private final ApplicationEventPublisher applicationEventPublisher;

    @Override
    public void publish(GameEvent event) {
        if (event.isPrivate()) {
            // Only send to the owning player — e.g. CARD_DRAWN
            String userId = String.valueOf(event.getPrivateTargetUserId());
            messagingTemplate.convertAndSendToUser(userId, "/queue/game", event);
            log.debug("Private event {} sent to user {}", event.getEventType(), userId);
        } else {
            // Send to all subscribers of this game channel
            messagingTemplate.convertAndSend(
                "/topic/game/" + event.getGameId(), event);
            log.debug("Public event {} sent to game {}", event.getEventType(), event.getGameId());
        }

        // Fire Spring event so async listeners persist the log
        applicationEventPublisher.publishEvent(new GameEventApplicationEvent(this, event));
    }
}
