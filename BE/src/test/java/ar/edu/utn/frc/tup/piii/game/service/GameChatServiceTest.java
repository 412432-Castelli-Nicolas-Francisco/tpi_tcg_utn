package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.dto.ChatHistoryResponse;
import ar.edu.utn.frc.tup.piii.game.dto.ChatMessageResponse;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.entity.GameChatMessage;
import ar.edu.utn.frc.tup.piii.game.repository.GameChatMessageRepository;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.PageImpl;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class GameChatServiceTest {

    @Mock private GameRepository gameRepository;
    @Mock private GameChatMessageRepository messageRepository;
    @Mock private UserRepository userRepository;
    @Mock private RateLimitService rateLimitService;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private AfterCommitExecutor afterCommitExecutor;
    @Mock private BotChatService botChatService;

    @InjectMocks
    private GameChatService service;

    @BeforeEach
    void setUp() {
        doAnswer(invocation -> {
            invocation.<Runnable>getArgument(0).run();
            return null;
        }).when(afterCommitExecutor).execute(any(Runnable.class));
    }

    @Test
    void sendMessagePersistsAndPublishesForActiveMember() {
        Game game = activeGame();
        User user = new User();
        user.setId(1L);
        user.setUsername("ash");
        when(gameRepository.findById(10L)).thenReturn(Optional.of(game));
        when(rateLimitService.isAllowed(any(), any(), eq(1), eq(1))).thenReturn(true);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(messageRepository.save(any(GameChatMessage.class))).thenAnswer(invocation -> {
            GameChatMessage message = invocation.getArgument(0);
            message.setId(5L);
            message.setCreatedAt(LocalDateTime.now());
            return message;
        });

        ChatMessageResponse response = service.sendHumanMessage(
            10L, 1L, "  hello\u0000   world  ");

        assertThat(response.message()).isEqualTo("hello world");
        verify(messagingTemplate).convertAndSend(
            eq("/topic/game/10/chat"), eq(response));
    }

    @Test
    void sendMessageRejectsOutsider() {
        when(gameRepository.findById(10L)).thenReturn(Optional.of(activeGame()));

        assertThatThrownBy(() -> service.sendHumanMessage(10L, 99L, "hello"))
            .isInstanceOf(ResponseStatusException.class);

        verify(messageRepository, never()).save(any());
    }

    @Test
    void sendMessageRejectsFinishedGame() {
        Game game = activeGame();
        game.setStatus("FINISHED");
        when(gameRepository.findById(10L)).thenReturn(Optional.of(game));

        assertThatThrownBy(() -> service.sendHumanMessage(10L, 1L, "hello"))
            .isInstanceOf(ResponseStatusException.class);

        verify(messageRepository, never()).save(any());
    }

    @Test
    void sendMessageAppliesOnePerSecondRateLimit() {
        when(gameRepository.findById(10L)).thenReturn(Optional.of(activeGame()));
        when(rateLimitService.isAllowed(any(), any(), eq(1), eq(1))).thenReturn(false);

        assertThatThrownBy(() -> service.sendHumanMessage(10L, 1L, "hello"))
            .isInstanceOf(ResponseStatusException.class);

        verify(messageRepository, never()).save(any());
    }

    @Test
    void historyReturnsMessagesInChronologicalOrder() {
        when(gameRepository.findById(10L)).thenReturn(Optional.of(activeGame()));
        GameChatMessage newer = message(2L, "second", LocalDateTime.now());
        GameChatMessage older = message(1L, "first", LocalDateTime.now().minusSeconds(1));
        when(messageRepository.findByGameId(eq(10L), any()))
            .thenReturn(new PageImpl<>(List.of(newer, older)));

        ChatHistoryResponse history = service.getHistory(10L, 1L, 0, 50);

        assertThat(history.messages()).extracting(ChatMessageResponse::message)
            .containsExactly("first", "second");
    }

    private Game activeGame() {
        return Game.builder()
            .id(10L)
            .matchType("ROOM")
            .player1Id(1L)
            .player2Id(2L)
            .status("ACTIVE")
            .build();
    }

    private GameChatMessage message(Long id, String text, LocalDateTime createdAt) {
        return GameChatMessage.builder()
            .id(id)
            .gameId(10L)
            .userId(1L)
            .username("ash")
            .message(text)
            .messageType("USER")
            .createdAt(createdAt)
            .build();
    }
}
