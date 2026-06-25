package ar.edu.utn.frc.tup.piii.world.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.world.dto.WorldPositionRequest;
import ar.edu.utn.frc.tup.piii.world.service.WorldLobbyService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorldPositionWsControllerTest {

    @Mock
    private SimpMessagingTemplate messaging;
    @Mock
    private UserRepository userRepository;
    @Mock
    private RateLimitService rateLimitService;
    @Mock
    private WorldLobbyService lobbyService;

    @Test
    void position_broadcasts_event_when_all_checks_pass() {
        User user = new User();
        user.setId(1L);
        user.setUsername("ash");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(rateLimitService.isAllowed(any(), any(), anyInt(), anyInt())).thenReturn(true);

        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        WorldPositionRequest req = new WorldPositionRequest(1.0f, 0.0f, 2.0f, 0.5f, "pikachu.glb");
        controller.position("base", () -> "1", req);

        verify(messaging).convertAndSend(any(String.class), any(Object.class));
        verify(lobbyService).heartbeat("base", "ash");
    }

    @Test
    void position_does_nothing_when_principal_is_null() {
        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        controller.position("base", null, new WorldPositionRequest(0, 0, 0, 0, null));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void position_does_nothing_when_principal_name_is_not_numeric() {
        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        controller.position("base", () -> "not-a-number", new WorldPositionRequest(0, 0, 0, 0, null));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void position_does_nothing_when_rate_limited() {
        when(rateLimitService.isAllowed(any(), any(), anyInt(), anyInt())).thenReturn(false);

        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        controller.position("base", () -> "1", new WorldPositionRequest(0, 0, 0, 0, null));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void position_does_nothing_when_user_not_found() {
        when(rateLimitService.isAllowed(any(), any(), anyInt(), anyInt())).thenReturn(true);
        when(userRepository.findById(1L)).thenReturn(Optional.empty());

        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        controller.position("base", () -> "1", new WorldPositionRequest(0, 0, 0, 0, null));

        verify(messaging, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void position_sanitizes_trainer_model_with_valid_input() {
        User user = new User();
        user.setId(1L);
        user.setUsername("ash");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(rateLimitService.isAllowed(any(), any(), anyInt(), anyInt())).thenReturn(true);

        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        // valid model name — no chars removed, substring is safe
        WorldPositionRequest req = new WorldPositionRequest(0, 0, 0, 0, "pikachu.glb");
        controller.position("base", () -> "1", req);

        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(messaging).convertAndSend(any(String.class), eventCaptor.capture());
        assertThat(eventCaptor.getValue()).isNotNull();
    }

    @Test
    void position_handles_null_trainer_model() {
        User user = new User();
        user.setId(1L);
        user.setUsername("ash");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(rateLimitService.isAllowed(any(), any(), anyInt(), anyInt())).thenReturn(true);

        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        WorldPositionRequest req = new WorldPositionRequest(1.0f, 2.0f, 3.0f, 0.0f, null);
        controller.position("base", () -> "1", req);

        verify(messaging).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    void position_sends_to_correct_lobby_topic() {
        User user = new User();
        user.setId(7L);
        user.setUsername("brock");
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(rateLimitService.isAllowed(any(), any(), anyInt(), anyInt())).thenReturn(true);

        WorldPositionWsController controller = new WorldPositionWsController(
            messaging, userRepository, rateLimitService, lobbyService);
        controller.position("arena", () -> "7", new WorldPositionRequest(0, 0, 0, 0, null));

        ArgumentCaptor<String> topicCaptor = ArgumentCaptor.forClass(String.class);
        verify(messaging).convertAndSend(topicCaptor.capture(), any(Object.class));
        assertThat(topicCaptor.getValue()).isEqualTo("/topic/world/arena");
    }
}
