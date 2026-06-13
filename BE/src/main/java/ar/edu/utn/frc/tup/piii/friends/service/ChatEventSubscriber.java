package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.friends.dto.ChatBroadcastMessage;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * Receives direct message events published by any backend instance over Redis
 * Pub/Sub and re-delivers them locally via {@link SimpMessagingTemplate}.
 *
 * Each backend instance keeps its own in-memory STOMP session registry, so a
 * {@code convertAndSendToUser} call only reaches sessions connected to that same
 * instance. Publishing to Redis lets every instance attempt local delivery —
 * the one holding the target user's session is the one that actually sends it.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ChatEventSubscriber implements MessageListener {

    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    @Override
    public void onMessage(Message message, byte[] pattern) {
        ChatBroadcastMessage broadcast;
        try {
            broadcast = objectMapper.readValue(message.getBody(), ChatBroadcastMessage.class);
        } catch (IOException ex) {
            log.warn("Failed to deserialize direct message broadcast: {}", ex.getMessage());
            return;
        }

        for (Long recipientUserId : broadcast.recipientUserIds()) {
            messagingTemplate.convertAndSendToUser(
                    recipientUserId.toString(), "/queue/social", broadcast.notification());
        }
    }
}
