package ar.edu.utn.frc.tup.piii.world.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.world.dto.WorldLobbyStatusResponse;
import ar.edu.utn.frc.tup.piii.world.service.WorldLobbyService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;

import java.security.Principal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorldLobbyControllerTest {

    @Mock
    private WorldLobbyService lobbyService;
    @Mock
    private UserRepository userRepository;

    @Test
    void status_returns_lobby_info_for_authenticated_user() {
        User user = new User();
        user.setId(1L);
        user.setUsername("ash");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(lobbyService.activeCount("base")).thenReturn(3);
        when(lobbyService.maxCapacity("base")).thenReturn(10);
        when(lobbyService.isFull("base", "ash")).thenReturn(false);

        WorldLobbyController controller = new WorldLobbyController(lobbyService, userRepository);
        Principal principal = () -> "1";

        ResponseEntity<WorldLobbyStatusResponse> response = controller.status("base", principal);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        WorldLobbyStatusResponse body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.lobbyId()).isEqualTo("base");
        assertThat(body.activePlayers()).isEqualTo(3);
        assertThat(body.maxPlayers()).isEqualTo(10);
        assertThat(body.full()).isFalse();
    }

    @Test
    void status_uses_empty_username_when_principal_is_null() {
        when(lobbyService.activeCount("base")).thenReturn(0);
        when(lobbyService.maxCapacity("base")).thenReturn(10);
        when(lobbyService.isFull("base", "")).thenReturn(false);

        WorldLobbyController controller = new WorldLobbyController(lobbyService, userRepository);

        ResponseEntity<WorldLobbyStatusResponse> response = controller.status("base", null);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        assertThat(response.getBody()).isNotNull();
    }

    @Test
    void status_uses_empty_username_when_principal_name_is_not_numeric() {
        when(lobbyService.activeCount("base")).thenReturn(0);
        when(lobbyService.maxCapacity("base")).thenReturn(10);
        when(lobbyService.isFull("base", "")).thenReturn(false);

        WorldLobbyController controller = new WorldLobbyController(lobbyService, userRepository);
        Principal principal = () -> "not-a-number";

        ResponseEntity<WorldLobbyStatusResponse> response = controller.status("base", principal);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
    }

    @Test
    void status_uses_empty_username_when_user_not_found_in_repository() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());
        when(lobbyService.activeCount("base")).thenReturn(0);
        when(lobbyService.maxCapacity("base")).thenReturn(10);
        when(lobbyService.isFull("base", "")).thenReturn(false);

        WorldLobbyController controller = new WorldLobbyController(lobbyService, userRepository);
        Principal principal = () -> "99";

        ResponseEntity<WorldLobbyStatusResponse> response = controller.status("base", principal);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
    }
}
