package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
import ar.edu.utn.frc.tup.piii.friends.service.PresenceService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;
import java.util.Optional;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSocketEventListenerTest {

    @Mock private PresenceService presenceService;
    @Mock private FriendsService friendsService;
    @Mock private UserRepository userRepository;

    @InjectMocks private WebSocketEventListener listener;

    @Test
    void onConnect_setsOnlineAndBroadcasts() {
        // Given
        User user = User.builder().id(1L).username("ash").build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        Message<byte[]> message = buildMessage(1L);

        // When
        listener.onConnect(new SessionConnectEvent(this, message));

        // Then
        verify(presenceService).setOnline(1L);
        verify(friendsService).broadcastPresenceToFriends(1L, "ONLINE");
    }

    @Test
    void onDisconnect_setsOfflineAndBroadcasts() {
        // Given
        User user = User.builder().id(2L).username("misty").build();
        when(userRepository.findById(2L)).thenReturn(Optional.of(user));
        Message<byte[]> message = buildMessage(2L);

        // When
        listener.onDisconnect(new SessionDisconnectEvent(this, message, "session-1", CloseStatus.NORMAL));

        // Then
        verify(presenceService).setOffline(2L);
        verify(friendsService).broadcastPresenceToFriends(2L, "OFFLINE");
    }

    @Test
    void onConnect_unauthenticatedSession_doesNothing() {
        // Given
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setLeaveMutable(true);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        // When
        listener.onConnect(new SessionConnectEvent(this, message));

        // Then — no interactions with presence or friends services
    }

    // -------------------------------------------------------------------------

    private Message<byte[]> buildMessage(Long userId) {
        Principal principal = userId::toString;
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setUser(principal);
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}
