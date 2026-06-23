package ar.edu.utn.frc.tup.piii.lobby;

import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.lobby.dto.RoomResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoom;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoomPlayer;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomPlayerRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomRepository;
import ar.edu.utn.frc.tup.piii.lobby.service.RoomService;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.locks.Lock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RoomServiceTest {

    @Mock private GameRoomRepository roomRepository;
    @Mock private GameRoomPlayerRepository roomPlayerRepository;
    @Mock private GameCreationService gameCreationService;
    @Mock private CompetitiveDeckService competitiveDeckService;
    @Mock private LockRegistry lockRegistry;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private AfterCommitExecutor afterCommitExecutor;

    @InjectMocks
    private RoomService roomService;

    @BeforeEach
    void setUp() {
        Lock lock = mock(Lock.class);
        when(lockRegistry.obtain(anyString())).thenReturn(lock);
        doAnswer(invocation -> {
            invocation.<Runnable>getArgument(0).run();
            return null;
        }).when(afterCommitExecutor).execute(any(Runnable.class));
    }

    @Test
    void createRoom_registersCreatorAsNotReady() {
        when(roomRepository.findByRoomCode(anyString())).thenReturn(Optional.empty());
        when(roomRepository.save(any(GameRoom.class))).thenAnswer(invocation -> {
            GameRoom room = invocation.getArgument(0);
            room.setId(1L);
            return room;
        });
        when(roomPlayerRepository.save(any(GameRoomPlayer.class)))
            .thenAnswer(invocation -> invocation.getArgument(0));
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of());

        RoomResponse response = roomService.createRoom(10L, 20L);

        ArgumentCaptor<GameRoomPlayer> member = ArgumentCaptor.forClass(GameRoomPlayer.class);
        verify(roomPlayerRepository).save(member.capture());
        assertThat(member.getValue().getUserId()).isEqualTo(10L);
        assertThat(member.getValue().isReady()).isFalse();
        assertThat(response.code()).matches("[A-Z0-9]{6}");
    }

    @Test
    void joinRoom_doesNotCreateGame() {
        GameRoom room = waitingRoom("ABC123", 1L);
        GameRoomPlayer creator = player(1L, 1L, 10L, false);
        when(roomRepository.findByRoomCode("ABC123")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.countByRoomId(1L)).thenReturn(1);
        when(roomPlayerRepository.findByRoomId(1L))
            .thenReturn(List.of(creator, player(2L, 2L, 20L, false)));

        RoomResponse response = roomService.joinRoom(2L, 20L, "abc123");

        assertThat(response.gameId()).isNull();
        assertThat(response.members()).hasSize(2);
        verify(gameCreationService, never()).createGame(any(), any());
    }

    @Test
    void creatorCannotJoinOwnRoom() {
        GameRoom room = waitingRoom("ABC123", 1L);
        when(roomRepository.findByRoomCode("ABC123")).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(1L, 10L, "ABC123"))
            .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                assertThat(exception.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void secondReadyCreatesExactlyOneGameAndPublishesRoomReady() {
        GameRoom room = waitingRoom("READY1", 1L);
        GameRoomPlayer creator = player(1L, 1L, 10L, true);
        GameRoomPlayer joiner = player(2L, 2L, 20L, false);
        when(roomRepository.findByRoomCode("READY1")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.findByRoomId(1L))
            .thenReturn(List.of(creator, joiner))
            .thenReturn(List.of(creator, joiner))
            .thenReturn(List.of(creator, joiner));
        when(roomPlayerRepository.save(any(GameRoomPlayer.class)))
            .thenAnswer(invocation -> invocation.getArgument(0));
        when(roomRepository.save(any(GameRoom.class)))
            .thenAnswer(invocation -> invocation.getArgument(0));
        when(gameCreationService.createGame(eq(1L), any()))
            .thenReturn(new CreateGameResponse(99L, "ACTIVE"));

        RoomResponse response = roomService.markReady(2L, "READY1");

        assertThat(response.gameId()).isEqualTo(99L);
        assertThat(response.status()).isEqualTo("ACTIVE");
        verify(gameCreationService).createGame(eq(1L), any());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> event = ArgumentCaptor.forClass(Map.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/room/READY1"), event.capture());
        assertThat(event.getValue()).containsEntry("eventType", "ROOM_READY");
    }

    @Test
    void repeatedReadyReturnsExistingGameWithoutCreatingAnother() {
        GameRoom room = waitingRoom("READY2", 1L);
        room.setStatus("ACTIVE");
        room.setGameId(77L);
        when(roomRepository.findByRoomCode("READY2")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of());

        RoomResponse response = roomService.markReady(1L, "READY2");

        assertThat(response.gameId()).isEqualTo(77L);
        verify(gameCreationService, never()).createGame(any(), any());
    }

    @Test
    void getRoomRejectsNonMember() {
        GameRoom room = waitingRoom("PRIVATE", 1L);
        when(roomRepository.findByRoomCode("PRIVATE")).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.getRoomByCode(9L, "PRIVATE"))
            .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                assertThat(exception.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    private GameRoom waitingRoom(String code, Long creatorId) {
        return GameRoom.builder()
            .id(1L)
            .creatorId(creatorId)
            .roomCode(code)
            .status("WAITING")
            .maxPlayers(2)
            .expiresAt(LocalDateTime.now().plusMinutes(10))
            .build();
    }

    private GameRoomPlayer player(Long userId, Long id, Long deckId, boolean ready) {
        return GameRoomPlayer.builder()
            .id(id)
            .roomId(1L)
            .userId(userId)
            .deckId(deckId)
            .ready(ready)
            .build();
    }
}
