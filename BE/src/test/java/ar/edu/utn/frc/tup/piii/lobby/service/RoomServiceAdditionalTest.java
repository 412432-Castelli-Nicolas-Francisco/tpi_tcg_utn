package ar.edu.utn.frc.tup.piii.lobby.service;

import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.lobby.dto.RoomResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoom;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoomPlayer;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomPlayerRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomRepository;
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
class RoomServiceAdditionalTest {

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

    // -------------------------------------------------------------------------
    // cancelRoom
    // -------------------------------------------------------------------------

    @Test
    void cancelRoom_success_marksFinished() {
        GameRoom room = waitingRoom("CANCEL1", 1L);
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(roomRepository.save(any(GameRoom.class)))
            .thenAnswer(inv -> inv.getArgument(0));
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of());

        roomService.cancelRoom(1L, 1L);

        assertThat(room.getStatus()).isEqualTo("FINISHED");
        verify(roomRepository).save(room);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> event = ArgumentCaptor.forClass(Map.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/room/CANCEL1"), event.capture());
        assertThat(event.getValue()).containsEntry("eventType", "ROOM_CANCELLED");
    }

    @Test
    void cancelRoom_notCreator_throwsForbidden() {
        GameRoom room = waitingRoom("CANCEL2", 1L);
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.cancelRoom(1L, 99L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void cancelRoom_activeRoom_throwsConflict() {
        GameRoom room = waitingRoom("CANCEL3", 1L);
        room.setStatus("ACTIVE");
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.cancelRoom(1L, 1L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void cancelRoom_notFound_throws404() {
        when(roomRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> roomService.cancelRoom(999L, 1L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // joinRoom: expired room
    // -------------------------------------------------------------------------

    @Test
    void joinRoom_expiredRoom_throwsGone() {
        GameRoom room = waitingRoom("EXPIRED1", 1L);
        room.setStatus("EXPIRED");
        when(roomRepository.findByRoomCode("EXPIRED1")).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(2L, 20L, "EXPIRED1"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.GONE));
    }

    @Test
    void joinRoom_pastExpiration_throwsGone() {
        GameRoom room = waitingRoom("EXP2", 1L);
        room.setExpiresAt(LocalDateTime.now().minusMinutes(5));
        when(roomRepository.findByRoomCode("EXP2")).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(2L, 20L, "EXP2"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.GONE));
    }

    @Test
    void joinRoom_finishedRoom_throwsConflict() {
        GameRoom room = waitingRoom("FIN1", 1L);
        room.setStatus("FINISHED");
        when(roomRepository.findByRoomCode("FIN1")).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(2L, 20L, "FIN1"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void joinRoom_activeRoom_throwsConflict() {
        GameRoom room = waitingRoom("ACT1", 1L);
        room.setStatus("ACTIVE");
        when(roomRepository.findByRoomCode("ACT1")).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(2L, 20L, "ACT1"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void joinRoom_fullRoom_throwsConflict() {
        GameRoom room = waitingRoom("FULL1", 1L);
        when(roomRepository.findByRoomCode("FULL1")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.existsByRoomIdAndUserId(1L, 2L)).thenReturn(false);
        when(roomPlayerRepository.countByRoomId(1L)).thenReturn(2);

        assertThatThrownBy(() -> roomService.joinRoom(2L, 20L, "FULL1"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void joinRoom_alreadyMember_returnsExistingRoom() {
        GameRoom room = waitingRoom("MEMBER1", 1L);
        when(roomRepository.findByRoomCode("MEMBER1")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.existsByRoomIdAndUserId(1L, 2L)).thenReturn(true);
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of(
            player(1L, 1L, 10L, false),
            player(2L, 2L, 20L, false)));

        RoomResponse response = roomService.joinRoom(2L, 20L, "member1");

        assertThat(response.code()).isEqualTo("MEMBER1");
        verify(roomPlayerRepository, never()).save(any());
    }

    @Test
    void joinRoom_notFound_throws404() {
        when(roomRepository.findByRoomCode("NOTFOUND")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> roomService.joinRoom(2L, 20L, "NOTFOUND"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // markReady: not enough players
    // -------------------------------------------------------------------------

    @Test
    void markReady_notEnoughPlayers_throwsConflict() {
        GameRoom room = waitingRoom("READY3", 1L);
        when(roomRepository.findByRoomCode("READY3")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of(
            player(1L, 1L, 10L, false)));

        assertThatThrownBy(() -> roomService.markReady(1L, "READY3"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void markReady_notMember_throwsForbidden() {
        GameRoom room = waitingRoom("READY4", 1L);
        when(roomRepository.findByRoomCode("READY4")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of(
            player(1L, 1L, 10L, false),
            player(2L, 2L, 20L, false)));

        assertThatThrownBy(() -> roomService.markReady(99L, "READY4"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void markReady_alreadyReady_doesNotSaveAgain() {
        GameRoom room = waitingRoom("READY5", 1L);
        GameRoomPlayer creator = player(1L, 1L, 10L, true);
        GameRoomPlayer joiner = player(2L, 2L, 20L, true); // already ready

        when(roomRepository.findByRoomCode("READY5")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.findByRoomId(1L))
            .thenReturn(List.of(creator, joiner))
            .thenReturn(List.of(creator, joiner));
        when(roomRepository.save(any(GameRoom.class)))
            .thenAnswer(inv -> inv.getArgument(0));
        when(gameCreationService.createGame(eq(1L), any()))
            .thenReturn(new CreateGameResponse(100L, "ACTIVE"));

        RoomResponse response = roomService.markReady(2L, "READY5");

        assertThat(response.gameId()).isEqualTo(100L);
    }

    // -------------------------------------------------------------------------
    // cleanupExpiredRooms
    // -------------------------------------------------------------------------

    @Test
    void cleanupExpiredRooms_noExpired_doesNothing() {
        when(roomRepository.findByStatusAndExpiresAtBefore(eq("WAITING"), any(LocalDateTime.class)))
            .thenReturn(List.of());

        roomService.cleanupExpiredRooms();

        verify(roomRepository, never()).saveAll(any());
    }

    @Test
    void cleanupExpiredRooms_marksExpired() {
        GameRoom room1 = waitingRoom("EXP1", 1L);
        GameRoom room2 = waitingRoom("EXP2", 2L);
        room2.setId(2L);
        room2.setRoomCode("EXP2");

        when(roomRepository.findByStatusAndExpiresAtBefore(eq("WAITING"), any(LocalDateTime.class)))
            .thenReturn(List.of(room1, room2));
        when(roomPlayerRepository.findByRoomId(any())).thenReturn(List.of());

        roomService.cleanupExpiredRooms();

        assertThat(room1.getStatus()).isEqualTo("EXPIRED");
        assertThat(room2.getStatus()).isEqualTo("EXPIRED");
        verify(roomRepository).saveAll(List.of(room1, room2));
    }

    // -------------------------------------------------------------------------
    // getRoomByCode: success
    // -------------------------------------------------------------------------

    @Test
    void getRoomByCode_success() {
        GameRoom room = waitingRoom("ABC123", 1L);
        when(roomRepository.findByRoomCode("ABC123")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.existsByRoomIdAndUserId(1L, 1L)).thenReturn(true);
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of(
            player(1L, 1L, 10L, false)));

        RoomResponse response = roomService.getRoomByCode(1L, "abc123");

        assertThat(response.code()).isEqualTo("ABC123");
        assertThat(response.status()).isEqualTo("WAITING");
    }

    @Test
    void getRoomByCode_notFound_throws404() {
        when(roomRepository.findByRoomCode("NOTFOUND")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> roomService.getRoomByCode(1L, "NOTFOUND"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // joinRoom: code normalization
    // -------------------------------------------------------------------------

    @Test
    void joinRoom_normalizesCode() {
        GameRoom room = waitingRoom("ABC123", 1L);
        when(roomRepository.findByRoomCode("ABC123")).thenReturn(Optional.of(room));
        when(roomPlayerRepository.existsByRoomIdAndUserId(1L, 2L)).thenReturn(false);
        when(roomPlayerRepository.countByRoomId(1L)).thenReturn(1);
        when(roomPlayerRepository.save(any(GameRoomPlayer.class)))
            .thenAnswer(inv -> inv.getArgument(0));
        when(roomPlayerRepository.findByRoomId(1L)).thenReturn(List.of(
            player(1L, 1L, 10L, false),
            player(2L, 2L, 20L, false)));

        RoomResponse response = roomService.joinRoom(2L, 20L, "  abc123  ");

        assertThat(response.code()).isEqualTo("ABC123");
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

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
