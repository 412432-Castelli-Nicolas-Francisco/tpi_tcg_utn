package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
@RequiredArgsConstructor
public class WebSocketMetricsListener {

    private final CodemonMetrics metrics;

    @EventListener
    public void handleSessionConnected(SessionConnectedEvent event) {
        metrics.recordUserConnected(StompHeaderAccessor.wrap(event.getMessage()).getSessionId());
    }

    @EventListener
    public void handleSessionDisconnected(SessionDisconnectEvent event) {
        metrics.recordUserDisconnected(event.getSessionId());
    }
}
