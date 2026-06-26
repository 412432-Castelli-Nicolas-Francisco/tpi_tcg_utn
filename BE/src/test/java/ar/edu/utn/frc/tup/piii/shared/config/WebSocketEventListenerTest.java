package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
import ar.edu.utn.frc.tup.piii.friends.service.PresenceService;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSocketEventListenerTest {

    @Mock private PresenceService presenceService;
    @Mock private FriendsService friendsService;
    @Mock private UserRepository userRepository;
    @Mock private RedisKeyBuilder redisKeyBuilder;
    @Mock private StringRedisTemplate redisTemplate;
    @Mock private ValueOperations<String, String> valueOps;

    @InjectMocks private WebSocketEventListener listener;

    @Test
    void onConnect_setsOnlineAndBroadcasts() {
        User user = User.builder().id(1L).username("ash").build();
        when(redisKeyBuilder.build(anyString(), anyString())).thenReturn("dev:ws_sessions:1");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.increment(anyString())).thenReturn(1L);
        Message<byte[]> message = buildMessage(1L);

        listener.onConnect(new SessionConnectEvent(this, message));

        verify(redisTemplate).expire(anyString(), any());
        verify(presenceService).setOnline(1L);
        verify(friendsService).broadcastPresenceToFriends(1L, "ONLINE");
    }

    @Test
    void onConnect_reusesExistingSession_doesNotBroadcast() {
        User user = User.builder().id(1L).username("ash").build();
        when(redisKeyBuilder.build(anyString(), anyString())).thenReturn("dev:ws_sessions:1");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.increment(anyString())).thenReturn(2L);
        Message<byte[]> message = buildMessage(1L);

        listener.onConnect(new SessionConnectEvent(this, message));

        verify(redisTemplate).expire(anyString(), any());
        verify(presenceService, never()).setOnline(any());
        verify(friendsService, never()).broadcastPresenceToFriends(any(), any());
    }

    @Test
    void onDisconnect_setsOfflineAndBroadcasts() {
        User user = User.builder().id(2L).username("misty").build();
        when(redisKeyBuilder.build(anyString(), anyString())).thenReturn("dev:ws_sessions:2");
        when(userRepository.findById(2L)).thenReturn(Optional.of(user));
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.decrement(anyString())).thenReturn(0L);
        Message<byte[]> message = buildMessage(2L);

        listener.onDisconnect(new SessionDisconnectEvent(this, message, "session-1", CloseStatus.NORMAL));

        verify(redisTemplate).delete(anyString());
        verify(presenceService).setOffline(2L);
        verify(friendsService).broadcastPresenceToFriends(2L, "OFFLINE");
    }

    @Test
    void onDisconnect_keepsSession_doesNothing() {
        User user = User.builder().id(2L).username("misty").build();
        when(redisKeyBuilder.build(anyString(), anyString())).thenReturn("dev:ws_sessions:2");
        when(userRepository.findById(2L)).thenReturn(Optional.of(user));
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.decrement(anyString())).thenReturn(1L);
        Message<byte[]> message = buildMessage(2L);

        listener.onDisconnect(new SessionDisconnectEvent(this, message, "session-2", CloseStatus.NORMAL));

        verify(presenceService, never()).setOffline(any());
        verify(friendsService, never()).broadcastPresenceToFriends(any(), any());
    }

    @Test
    void onConnect_unauthenticatedSession_doesNothing() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setLeaveMutable(true);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        listener.onConnect(new SessionConnectEvent(this, message));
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
