package ar.edu.utn.frc.tup.piii.shared.presence;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;

/**
 * Bridges Spring's STOMP session events into {@link ConnectionService}.
 *
 * Per WebSocketConfig the Principal name is the numeric userId, so it parses
 * cleanly to a Long here.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketSessionListener {

    private final ConnectionService connectionService;

    @EventListener
    public void onSessionConnected(SessionConnectedEvent event) {
        Long userId = extractUserId(event.getUser());
        if (userId == null) return;
        try {
            connectionService.onConnect(userId);
        } catch (RuntimeException ex) {
            log.warn("onSessionConnected failed for user {}: {}", userId, ex.getMessage());
        }
    }

    @EventListener
    public void onSessionDisconnect(SessionDisconnectEvent event) {
        Long userId = extractUserId(event.getUser());
        if (userId == null) {
            // Fall back to the StompHeaderAccessor user if the event-level user is null
            StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
            userId = extractUserId(accessor.getUser());
        }
        if (userId == null) return;
        try {
            connectionService.onDisconnect(userId);
        } catch (RuntimeException ex) {
            log.warn("onSessionDisconnect failed for user {}: {}", userId, ex.getMessage());
        }
    }

    private Long extractUserId(Principal principal) {
        if (principal == null || principal.getName() == null) return null;
        try {
            return Long.parseLong(principal.getName());
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
