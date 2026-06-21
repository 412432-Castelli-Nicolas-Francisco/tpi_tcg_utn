package ar.edu.utn.frc.tup.piii.shared.presence;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.support.GenericMessage;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;
import java.util.Map;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class WebSocketSessionListenerTest {

    @Mock
    private ConnectionService connectionService;

    @InjectMocks
    private WebSocketSessionListener listener;

    private Principal principal(String name) {
        return () -> name;
    }

    // ── onSessionConnected ────────────────────────────────────────────

    @Test
    void onSessionConnected_callsOnConnect() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionConnectedEvent event = new SessionConnectedEvent(this, message, principal("42"));

        listener.onSessionConnected(event);

        verify(connectionService).onConnect(42L);
    }

    @Test
    void onSessionConnected_skipsWhenUserIsNull() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionConnectedEvent event = new SessionConnectedEvent(this, message, null);

        listener.onSessionConnected(event);

        verify(connectionService, never()).onConnect(42L);
    }

    @Test
    void onSessionConnected_skipsWhenPrincipalNameNotParseable() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionConnectedEvent event = new SessionConnectedEvent(this, message, principal("not-a-number"));

        listener.onSessionConnected(event);

        verify(connectionService, never()).onConnect(42L);
    }

    @Test
    void onSessionConnected_handlesRuntimeException() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionConnectedEvent event = new SessionConnectedEvent(this, message, principal("42"));
        doThrow(new RuntimeException("boom")).when(connectionService).onConnect(42L);

        // Should not throw
        listener.onSessionConnected(event);
    }

    // ── onSessionDisconnect ───────────────────────────────────────────

    @Test
    void onSessionDisconnect_callsOnDisconnect() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionDisconnectEvent event = new SessionDisconnectEvent(
                this, message, "session-123", null, principal("42"));

        listener.onSessionDisconnect(event);

        verify(connectionService).onDisconnect(42L);
    }

    @Test
    void onSessionDisconnect_skipsWhenUserIsNull() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionDisconnectEvent event = new SessionDisconnectEvent(
                this, message, "session-123", null, null);

        listener.onSessionDisconnect(event);

        verify(connectionService, never()).onDisconnect(42L);
    }

    @Test
    void onSessionDisconnect_skipsWhenPrincipalNameNotParseable() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionDisconnectEvent event = new SessionDisconnectEvent(
                this, message, "session-123", null, principal("invalid"));

        listener.onSessionDisconnect(event);

        verify(connectionService, never()).onDisconnect(42L);
    }

    @Test
    void onSessionDisconnect_handlesRuntimeException() {
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionDisconnectEvent event = new SessionDisconnectEvent(
                this, message, "session-123", null, principal("42"));
        doThrow(new RuntimeException("disconnect error")).when(connectionService).onDisconnect(42L);

        // Should not throw
        listener.onSessionDisconnect(event);
    }

    @Test
    void onSessionDisconnect_extractsFromPrincipalNameNull() {
        // Principal with null name
        Principal nullNamePrincipal = () -> null;
        Message<byte[]> message = new GenericMessage<>(new byte[0]);
        SessionDisconnectEvent event = new SessionDisconnectEvent(
                this, message, "session-123", null, nullNamePrincipal);

        listener.onSessionDisconnect(event);

        verify(connectionService, never()).onDisconnect(42L);
    }
}
