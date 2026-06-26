package ar.edu.utn.frc.tup.piii.friends.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PresenceWsControllerTest {

    @Mock
    private ar.edu.utn.frc.tup.piii.friends.service.PresenceService friendsPresenceService;
    @Mock
    private ar.edu.utn.frc.tup.piii.shared.presence.PresenceService dashboardPresence;
    @Mock
    private FriendsService friendsService;

    @Test
    void heartbeat_updates_presence_with_active_state() {
        PresenceWsController controller = new PresenceWsController(friendsPresenceService, dashboardPresence, friendsService);
        controller.heartbeat(() -> "1", new PresenceWsController.HeartbeatPayload("active"));

        verify(friendsPresenceService).renewPresence(1L);
        verify(dashboardPresence).recordHeartbeat(1L, "active");
    }

    @Test
    void heartbeat_uses_default_state_when_payload_is_null() {
        PresenceWsController controller = new PresenceWsController(friendsPresenceService, dashboardPresence, friendsService);
        controller.heartbeat(() -> "2", null);

        verify(friendsPresenceService).renewPresence(2L);
        verify(dashboardPresence).recordHeartbeat(2L, "active");
    }

    @Test
    void heartbeat_broadcasts_resolved_playing_status_on_in_game_transition() {
        when(dashboardPresence.getHeartbeatState(3L)).thenReturn("active");
        when(friendsService.resolvePlayingStatus(3L)).thenReturn("PLAYING_QUEUE");

        PresenceWsController controller = new PresenceWsController(friendsPresenceService, dashboardPresence, friendsService);
        controller.heartbeat(() -> "3", new PresenceWsController.HeartbeatPayload("in_game"));

        verify(friendsService).broadcastPresenceToFriends(3L, "PLAYING_QUEUE");
    }

    @Test
    void heartbeat_does_nothing_when_principal_is_null() {
        PresenceWsController controller = new PresenceWsController(friendsPresenceService, dashboardPresence, friendsService);
        controller.heartbeat(null, null);

        verify(friendsPresenceService, never()).renewPresence(anyLong());
        verify(dashboardPresence, never()).recordHeartbeat(anyLong(), anyString());
    }

    @Test
    void heartbeat_does_nothing_when_principal_name_is_not_numeric() {
        PresenceWsController controller = new PresenceWsController(friendsPresenceService, dashboardPresence, friendsService);
        controller.heartbeat(() -> "not-a-number", null);

        verify(friendsPresenceService, never()).renewPresence(anyLong());
    }
}
