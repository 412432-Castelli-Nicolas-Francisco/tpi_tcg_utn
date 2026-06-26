package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
import ar.edu.utn.frc.tup.piii.friends.service.PresenceService;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;
import java.time.Duration;

@Component
@RequiredArgsConstructor
@Slf4j
public class WebSocketEventListener {

    private static final String SESSION_COUNTER_PREFIX = "ws_sessions";
    private static final Duration COUNTER_TTL = Duration.ofHours(1);

    private final PresenceService presenceService;
    private final FriendsService friendsService;
    private final UserRepository userRepository;
    private final RedisKeyBuilder redisKeyBuilder;
    private final StringRedisTemplate redisTemplate;

    @EventListener
    public void onConnect(SessionConnectEvent event) {
        User user = extractUser(StompHeaderAccessor.wrap(event.getMessage()).getUser());
        if (user == null) return;

        Long sessionCount = redisTemplate.opsForValue().increment(sessionCounterKey(user.getId()));
        redisTemplate.expire(sessionCounterKey(user.getId()), COUNTER_TTL);

        if (sessionCount == 1) {
            presenceService.setOnline(user.getId());
            friendsService.broadcastPresenceToFriends(user.getId(), "ONLINE");
        }
        log.info("WebSocket connected: userId={} username={} sessions={}", user.getId(), user.getUsername(), sessionCount);
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        User user = extractUser(StompHeaderAccessor.wrap(event.getMessage()).getUser());
        if (user == null) return;

        Long sessionCount = redisTemplate.opsForValue().decrement(sessionCounterKey(user.getId()));
        if (sessionCount == null || sessionCount <= 0) {
            redisTemplate.delete(sessionCounterKey(user.getId()));
            presenceService.setOffline(user.getId());
            friendsService.broadcastPresenceToFriends(user.getId(), "OFFLINE");
        }
        log.info("WebSocket disconnected: userId={} username={} sessions={}", user.getId(), user.getUsername(), sessionCount);
    }

    private User extractUser(Principal principal) {
        if (principal == null) {
            return null;
        }
        try {
            Long userId = Long.parseLong(principal.getName());
            return userRepository.findById(userId).orElse(null);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private String sessionCounterKey(Long userId) {
        return redisKeyBuilder.build(SESSION_COUNTER_PREFIX, userId.toString());
    }
}
