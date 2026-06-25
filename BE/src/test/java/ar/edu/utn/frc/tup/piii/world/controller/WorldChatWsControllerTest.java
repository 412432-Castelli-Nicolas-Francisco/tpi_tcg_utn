package ar.edu.utn.frc.tup.piii.world.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.world.dto.WorldChatRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.security.Principal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorldChatWsControllerTest {

    @Mock
    private SimpMessagingTemplate messaging;
    @Mock
    private UserRepository userRepository;
    @Mock
    private RateLimitService rateLimitService;

    @Test
    void chat_broadcasts_message_when_all_checks_pass() {
        User user = new User();
        user.setId(1L);
        user.setUsername("ash");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(rateLimitService.isAllowed(any(), any(), any(int.class), any(int.class))).thenReturn(true);

        WorldChatWsController controller = new WorldChatWsController(messaging, userRepository, rateLimitService);
        controller.chat("base", () -> "1", new WorldChatRequest("Hello world"));

        verify(messaging).convertAndSend(eq("/topic/world/base"), any(Object.class));
    }

    @Test
    void chat_does_nothing_when_principal_is_null() {
        WorldChatWsController controller = new WorldChatWsController(messaging, userRepository, rateLimitService);
        controller.chat("base", null, new WorldChatRequest("Hello"));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void chat_does_nothing_when_principal_name_is_not_numeric() {
        WorldChatWsController controller = new WorldChatWsController(messaging, userRepository, rateLimitService);
        controller.chat("base", () -> "not-a-number", new WorldChatRequest("Hello"));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void chat_does_nothing_when_rate_limited() {
        when(rateLimitService.isAllowed(any(), any(), any(int.class), any(int.class))).thenReturn(false);

        WorldChatWsController controller = new WorldChatWsController(messaging, userRepository, rateLimitService);
        controller.chat("base", () -> "1", new WorldChatRequest("Hello"));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void chat_does_nothing_when_user_not_found() {
        when(rateLimitService.isAllowed(any(), any(), any(int.class), any(int.class))).thenReturn(true);
        when(userRepository.findById(1L)).thenReturn(Optional.empty());

        WorldChatWsController controller = new WorldChatWsController(messaging, userRepository, rateLimitService);
        controller.chat("base", () -> "1", new WorldChatRequest("Hello"));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void chat_does_nothing_when_message_sanitization_fails() {
        when(rateLimitService.isAllowed(any(), any(), any(int.class), any(int.class))).thenReturn(true);

        WorldChatWsController controller = new WorldChatWsController(messaging, userRepository, rateLimitService);
        // null content triggers ResponseStatusException in sanitize()
        controller.chat("base", () -> "1", new WorldChatRequest(null));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void chat_sends_to_correct_lobby_topic() {
        User user = new User();
        user.setId(5L);
        user.setUsername("misty");
        when(userRepository.findById(5L)).thenReturn(Optional.of(user));
        when(rateLimitService.isAllowed(any(), any(), any(int.class), any(int.class))).thenReturn(true);

        WorldChatWsController controller = new WorldChatWsController(messaging, userRepository, rateLimitService);
        controller.chat("arena", () -> "5", new WorldChatRequest("Nice battle!"));

        ArgumentCaptor<String> topicCaptor = ArgumentCaptor.forClass(String.class);
        verify(messaging).convertAndSend(topicCaptor.capture(), any(Object.class));
        assertThat(topicCaptor.getValue()).isEqualTo("/topic/world/arena");
    }
}
