package ar.edu.utn.frc.tup.piii.lobby.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.lobby.dto.JoinQueueRequest;
import ar.edu.utn.frc.tup.piii.lobby.dto.QueueStatusResponse;
import ar.edu.utn.frc.tup.piii.lobby.service.MatchmakingService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchmakingControllerTest {

    @Mock
    private MatchmakingService matchmakingService;

    @Test
    void join_calls_service_and_returns_status() {
        User user = new User();
        user.setId(1L);
        QueueStatusResponse status = new QueueStatusResponse(true, 1, 0, null, false, null, null, null);
        when(matchmakingService.getStatus(1L)).thenReturn(status);

        MatchmakingController controller = new MatchmakingController(matchmakingService);
        QueueStatusResponse result = controller.join(user, new JoinQueueRequest(10L));

        verify(matchmakingService).joinQueue(1L, 10L);
        verify(matchmakingService).getStatus(1L);
        assertThat(result).isEqualTo(status);
    }

    @Test
    void leave_calls_service_with_user_id() {
        User user = new User();
        user.setId(2L);

        MatchmakingController controller = new MatchmakingController(matchmakingService);
        controller.leave(user);

        verify(matchmakingService).leaveQueue(2L);
    }

    @Test
    void status_returns_queue_status() {
        User user = new User();
        user.setId(3L);
        QueueStatusResponse status = new QueueStatusResponse(false, 0, 0, null, false, null, null, null);
        when(matchmakingService.getStatus(3L)).thenReturn(status);

        MatchmakingController controller = new MatchmakingController(matchmakingService);
        QueueStatusResponse result = controller.status(user);

        assertThat(result).isEqualTo(status);
    }

    @Test
    void join_extracts_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("7");
        QueueStatusResponse status = new QueueStatusResponse(true, 1, 0, null, false, null, null, null);
        when(matchmakingService.getStatus(7L)).thenReturn(status);

        MatchmakingController controller = new MatchmakingController(matchmakingService);
        controller.join(principal, new JoinQueueRequest(5L));

        verify(matchmakingService).joinQueue(7L, 5L);
    }

    @Test
    void leave_extracts_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("8");

        MatchmakingController controller = new MatchmakingController(matchmakingService);
        controller.leave(principal);

        verify(matchmakingService).leaveQueue(8L);
    }

    @Test
    void status_extracts_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("9");
        QueueStatusResponse status = new QueueStatusResponse(false, 0, 0, null, false, null, null, null);
        when(matchmakingService.getStatus(9L)).thenReturn(status);

        MatchmakingController controller = new MatchmakingController(matchmakingService);
        QueueStatusResponse result = controller.status(principal);

        assertThat(result).isEqualTo(status);
    }
}
