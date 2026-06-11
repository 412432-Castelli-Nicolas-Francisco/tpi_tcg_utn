package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
import ar.edu.utn.frc.tup.piii.friends.service.PresenceService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;

@Component
@RequiredArgsConstructor
@Slf4j
public class WebSocketEventListener {

    private final PresenceService presenceService;
    private final FriendsService friendsService;
    private final UserRepository userRepository;

    @EventListener
    public void onConnect(SessionConnectEvent event) {
        User user = extractUser(StompHeaderAccessor.wrap(event.getMessage()).getUser());
        if (user == null) return;

        presenceService.setOnline(user.getId());
        friendsService.broadcastPresenceToFriends(user.getId(), "ONLINE");
        log.info("WebSocket connected: userId={} username={}", user.getId(), user.getUsername());
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        User user = extractUser(StompHeaderAccessor.wrap(event.getMessage()).getUser());
        if (user == null) return;

        presenceService.setOffline(user.getId());
        friendsService.broadcastPresenceToFriends(user.getId(), "OFFLINE");
        log.info("WebSocket disconnected: userId={} username={}", user.getId(), user.getUsername());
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
}
