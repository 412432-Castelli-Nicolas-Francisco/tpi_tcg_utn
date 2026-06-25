package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.friends.dto.DirectMessageHistoryResponse;
import java.util.List;
import ar.edu.utn.frc.tup.piii.friends.service.DirectMessageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DirectMessageControllerTest {

    @Mock
    private DirectMessageService directMessageService;

    @Test
    void history_delegates_to_service() {
        User user = new User();
        user.setId(1L);
        DirectMessageHistoryResponse expected = new DirectMessageHistoryResponse(List.of(), 0, 50, 0L, 0);
        when(directMessageService.getHistory(5L, 1L, 0, 50)).thenReturn(expected);

        DirectMessageController controller = new DirectMessageController(directMessageService);
        DirectMessageHistoryResponse result = controller.history(5L, user, 0, 50);

        assertThat(result).isEqualTo(expected);
    }

    @Test
    void unreadCounts_delegates_to_service() {
        User user = new User();
        user.setId(2L);
        when(directMessageService.getUnreadCounts(2L)).thenReturn(Map.of(3L, 5L));

        DirectMessageController controller = new DirectMessageController(directMessageService);
        Map<Long, Long> result = controller.unreadCounts(user);

        assertThat(result).containsEntry(3L, 5L);
    }

    @Test
    void markAsRead_delegates_to_service() {
        User user = new User();
        user.setId(3L);

        DirectMessageController controller = new DirectMessageController(directMessageService);
        controller.markAsRead(10L, user);

        verify(directMessageService).markAsRead(10L, 3L);
    }

    @Test
    void history_extracts_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("7");
        DirectMessageHistoryResponse resp = new DirectMessageHistoryResponse(List.of(), 0, 50, 0L, 0);
        when(directMessageService.getHistory(1L, 7L, 0, 50)).thenReturn(resp);

        DirectMessageController controller = new DirectMessageController(directMessageService);
        controller.history(1L, principal, 0, 50);

        verify(directMessageService).getHistory(1L, 7L, 0, 50);
    }
}
