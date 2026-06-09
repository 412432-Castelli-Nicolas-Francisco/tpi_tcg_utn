package ar.edu.utn.frc.tup.piii.game.adapter.observer;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

class GameEventPublisherTest {

    private SimpMessagingTemplate messagingTemplate;
    private ApplicationEventPublisher applicationEventPublisher;
    private GameEventPublisher publisher;

    @BeforeEach
    void setUp() {
        messagingTemplate = mock(SimpMessagingTemplate.class);
        applicationEventPublisher = mock(ApplicationEventPublisher.class);
        publisher = new GameEventPublisher(messagingTemplate, applicationEventPublisher);
    }

    @Test
    void publish_privateEvent_sentToUserQueueOnly() {
        GameEvent event = GameEvent.builder()
            .eventType("CARD_DRAWN")
            .gameId(7L)
            .privateEvent(true)
            .privateTargetUserId(42L)
            .build();

        publisher.publish(event);

        verify(messagingTemplate).convertAndSendToUser(eq("42"), eq("/queue/game"), eq(event));
        verify(messagingTemplate, never()).convertAndSend(eq("/topic/game/7"), (Object) any());
        verify(applicationEventPublisher).publishEvent(any(GameEventApplicationEvent.class));
    }

    @Test
    void publish_publicEvent_sentToGameTopic() {
        GameEvent event = GameEvent.builder()
            .eventType("DAMAGE_DEALT")
            .gameId(7L)
            .build();

        publisher.publish(event);

        verify(messagingTemplate).convertAndSend(eq("/topic/game/7"), (Object) eq(event));
        verify(messagingTemplate, never()).convertAndSendToUser(any(), any(), (Object) any());
        verify(applicationEventPublisher).publishEvent(any(GameEventApplicationEvent.class));
    }
}
