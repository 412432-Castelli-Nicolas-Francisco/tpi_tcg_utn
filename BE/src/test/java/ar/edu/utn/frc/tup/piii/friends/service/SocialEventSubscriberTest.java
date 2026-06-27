package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.friends.dto.SocialBroadcastMessage;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.connection.Message;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SocialEventSubscriberTest {

    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private Message message;

    private ObjectMapper objectMapper;
    private SocialEventSubscriber subscriber;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        subscriber = new SocialEventSubscriber(messagingTemplate, objectMapper);
    }

    @Test
    void onMessage_deliversNotificationToEachRecipient() throws Exception {
        // Given
        var notification = objectMapper.createObjectNode()
                .put("eventType", "FRIEND_REQUEST_RECEIVED");
        SocialBroadcastMessage broadcast = new SocialBroadcastMessage(notification, List.of(1L, 2L));
        when(message.getBody()).thenReturn(objectMapper.writeValueAsBytes(broadcast));

        // When
        subscriber.onMessage(message, null);

        // Then
        verify(messagingTemplate).convertAndSendToUser(eq("1"), eq("/queue/social"), eq(notification));
        verify(messagingTemplate).convertAndSendToUser(eq("2"), eq("/queue/social"), eq(notification));
    }

    @Test
    void onMessage_invalidPayload_doesNothing() {
        // Given
        when(message.getBody()).thenReturn("not-json".getBytes(StandardCharsets.UTF_8));

        // When
        subscriber.onMessage(message, null);

        // Then
        verify(messagingTemplate, never()).convertAndSendToUser(any(), any(), any());
    }
}
