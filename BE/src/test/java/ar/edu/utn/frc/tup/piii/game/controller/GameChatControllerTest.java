package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.game.dto.ChatHistoryResponse;
import ar.edu.utn.frc.tup.piii.game.dto.ChatMessageResponse;
import ar.edu.utn.frc.tup.piii.game.dto.SendChatMessageRequest;
import ar.edu.utn.frc.tup.piii.game.service.GameChatService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GameChatControllerTest {

    @Mock
    private GameChatService gameChatService;

    @Test
    void send_delegates_to_service_with_user_principal() {
        User user = new User();
        user.setId(1L);
        ChatMessageResponse expected = new ChatMessageResponse(1L, 10L, 1L, "ash", "Hello", "HUMAN", LocalDateTime.now());
        when(gameChatService.sendHumanMessage(10L, 1L, "Hello")).thenReturn(expected);

        GameChatController controller = new GameChatController(gameChatService);
        ChatMessageResponse result = controller.send(10L, user, new SendChatMessageRequest("Hello"));

        assertThat(result).isEqualTo(expected);
        verify(gameChatService).sendHumanMessage(10L, 1L, "Hello");
    }

    @Test
    void send_extracts_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("5");
        ChatMessageResponse expected = new ChatMessageResponse(2L, 10L, 5L, "trainer", "Hi", "HUMAN", LocalDateTime.now());
        when(gameChatService.sendHumanMessage(10L, 5L, "Hi")).thenReturn(expected);

        GameChatController controller = new GameChatController(gameChatService);
        controller.send(10L, principal, new SendChatMessageRequest("Hi"));

        verify(gameChatService).sendHumanMessage(10L, 5L, "Hi");
    }

    @Test
    void history_delegates_to_service() {
        User user = new User();
        user.setId(2L);
        ChatHistoryResponse expected = new ChatHistoryResponse(List.of(), 0, 50, 0L, 0);
        when(gameChatService.getHistory(20L, 2L, 0, 50)).thenReturn(expected);

        GameChatController controller = new GameChatController(gameChatService);
        ChatHistoryResponse result = controller.history(20L, user, 0, 50);

        assertThat(result).isEqualTo(expected);
    }
}
