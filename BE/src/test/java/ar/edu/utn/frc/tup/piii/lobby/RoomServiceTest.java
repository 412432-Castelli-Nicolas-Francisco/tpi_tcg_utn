package ar.edu.utn.frc.tup.piii.lobby;

import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.lobby.dto.RoomResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoom;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoomPlayer;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomPlayerRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomRepository;
import ar.edu.utn.frc.tup.piii.lobby.service.RoomService;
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
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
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
    @Mock private LockRegistry lockRegistry;
    @Mock private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private RoomService roomService;

    private Lock mockLock;

    @BeforeEach
    void setupLock() {
        mockLock = mock(Lock.class);
        when(lockRegistry.obtain(anyString())).thenReturn(mockLock);
    }

    // -------------------------------------------------------------------------
    // createRoom
    // -------------------------------------------------------------------------

    @Test
    void createRoom_generatesAlphanumericCodeOfExactlySixChars() {
        when(roomRepository.findByRoomCode(anyString())).thenReturn(Optional.empty());
        when(roomRepository.save(any(GameRoom.class)))
            .thenAnswer(inv -> { GameRoom r = inv.getArgument(0); r.setId(1L); return r; });
        when(roomPlayerRepository.save(any(GameRoomPlayer.class)))
            .thenAnswer(inv -> inv.getArgument(0));

        RoomResponse response = roomService.createRoom(10L, 1L);

        assertThat(response.roomCode()).hasSize(6);
        assertThat(response.roomCode()).matches("[A-Z0-9]{6}");
    }

    @Test
    void createRoom_retriesOnCodeCollision() {
        // First call returns collision, second is free
        when(roomRepository.findByRoomCode(anyString()))
            .thenReturn(Optional.of(waitingRoom("TAKEN1", 99L)))
            .thenReturn(Optional.empty());
        when(roomRepository.save(any(GameRoom.class)))
            .thenAnswer(inv -> { GameRoom r = inv.getArgument(0); r.setId(2L); return r; });
        when(roomPlayerRepository.save(any(GameRoomPlayer.class)))
            .thenAnswer(inv -> inv.getArgument(0));

        RoomResponse response = roomService.createRoom(10L, 1L);

        assertThat(response.roomCode()).matches("[A-Z0-9]{6}");
    }

    // -------------------------------------------------------------------------
    // joinRoom — happy path + WS verification
    // -------------------------------------------------------------------------

    @Test
    void joinRoom_withValidCode_returnsResponseWithGameId() {
        String code = "ABC123";
        Long creatorId = 1L;
        Long joinerId  = 2L;

        GameRoom room = waitingRoom(code, creatorId);
        when(roomRepository.findByRoomCode(code)).thenReturn(Optional.of(room));
        when(roomRepository.save(any(GameRoom.class))).thenAnswer(inv -> inv.getArgument(0));
        when(roomPlayerRepository.save(any(GameRoomPlayer.class))).thenAnswer(inv -> inv.getArgument(0));

        GameRoomPlayer creatorPlayer = player(1L, room.getId(), creatorId, 10L);
        GameRoomPlayer joinerPlayer  = player(2L, room.getId(), joinerId, 20L);
        when(roomPlayerRepository.findByRoomId(room.getId()))
            .thenReturn(List.of(creatorPlayer, joinerPlayer));

        when(gameCreationService.createGame(eq(creatorId), any()))
            .thenReturn(new CreateGameResponse(42L, "ACTIVE"));

        RoomResponse response = roomService.joinRoom(joinerId, 20L, code);

        assertThat(response.gameId()).isEqualTo(42L);
        assertThat(response.status()).isEqualTo("ACTIVE");
    }

    @Test
    @SuppressWarnings("unchecked")
    void joinRoom_publishesRoomReadyWebSocketEvent() {
        String code = "WS1234";
        Long creatorId = 1L;
        Long joinerId  = 2L;

        GameRoom room = waitingRoom(code, creatorId);
        when(roomRepository.findByRoomCode(code)).thenReturn(Optional.of(room));
        when(roomRepository.save(any(GameRoom.class))).thenAnswer(inv -> inv.getArgument(0));
        when(roomPlayerRepository.save(any(GameRoomPlayer.class))).thenAnswer(inv -> inv.getArgument(0));
        when(roomPlayerRepository.findByRoomId(room.getId()))
            .thenReturn(List.of(
                player(1L, room.getId(), creatorId, 10L),
                player(2L, room.getId(), joinerId,  20L)
            ));
        when(gameCreationService.createGame(any(), any()))
            .thenReturn(new CreateGameResponse(7L, "ACTIVE"));

        roomService.joinRoom(joinerId, 20L, code);

        ArgumentCaptor<Map> eventCaptor = ArgumentCaptor.forClass(Map.class);
        verify(messagingTemplate).convertAndSend(
            eq("/topic/room/" + code),
            eventCaptor.capture()
        );
        Map<?, ?> event = eventCaptor.getValue();
        assertThat(event.get("eventType")).isEqualTo("ROOM_READY");
        assertThat(event.get("gameId")).isEqualTo(7L);
        assertThat(event.get("roomCode")).isEqualTo(code);
    }

    // -------------------------------------------------------------------------
    // joinRoom — expired status
    // -------------------------------------------------------------------------

    @Test
    void joinRoom_withExpiredStatus_throws410() {
        String code = "EXPIR1";
        GameRoom room = GameRoom.builder()
            .id(1L).creatorId(99L).roomCode(code)
            .status("EXPIRED")
            .expiresAt(LocalDateTime.now().minusMinutes(1))
            .build();
        when(roomRepository.findByRoomCode(code)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(2L, 5L, code))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.GONE));

        verify(gameCreationService, never()).createGame(any(), any());
    }

    @Test
    void joinRoom_withPassedExpiresAt_throws410() {
        String code = "EXPTM1";
        // status still WAITING but time already passed
        GameRoom room = GameRoom.builder()
            .id(1L).creatorId(99L).roomCode(code)
            .status("WAITING")
            .expiresAt(LocalDateTime.now().minusSeconds(1))
            .build();
        when(roomRepository.findByRoomCode(code)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(2L, 5L, code))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.GONE));
    }

    // -------------------------------------------------------------------------
    // joinRoom — already active
    // -------------------------------------------------------------------------

    @Test
    void joinRoom_withActiveRoom_throws409() {
        String code = "ACT001";
        GameRoom room = GameRoom.builder()
            .id(1L).creatorId(99L).roomCode(code)
            .status("ACTIVE")
            .expiresAt(LocalDateTime.now().plusMinutes(5))
            .build();
        when(roomRepository.findByRoomCode(code)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.joinRoom(2L, 5L, code))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    // -------------------------------------------------------------------------
    // joinRoom — not found
    // -------------------------------------------------------------------------

    @Test
    void joinRoom_withUnknownCode_throws404() {
        when(roomRepository.findByRoomCode("XXXXXX")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> roomService.joinRoom(2L, 5L, "XXXXXX"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // getRoomByCode
    // -------------------------------------------------------------------------

    @Test
    void getRoomByCode_existingCode_returnsResponse() {
        GameRoom room = waitingRoom("GET001", 5L);
        when(roomRepository.findByRoomCode("GET001")).thenReturn(Optional.of(room));

        RoomResponse response = roomService.getRoomByCode("GET001");

        assertThat(response.roomCode()).isEqualTo("GET001");
        assertThat(response.status()).isEqualTo("WAITING");
    }

    @Test
    void getRoomByCode_unknownCode_throws404() {
        when(roomRepository.findByRoomCode("NOROOM")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> roomService.getRoomByCode("NOROOM"))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // cancelRoom — creator
    // -------------------------------------------------------------------------

    @Test
    void cancelRoom_byCreator_marksFinished() {
        Long roomId = 1L;
        Long userId = 10L;
        GameRoom room = waitingRoom("CODE01", userId);
        room.setId(roomId);
        when(roomRepository.findById(roomId)).thenReturn(Optional.of(room));
        when(roomRepository.save(any(GameRoom.class))).thenAnswer(inv -> inv.getArgument(0));

        roomService.cancelRoom(roomId, userId);

        ArgumentCaptor<GameRoom> captor = ArgumentCaptor.forClass(GameRoom.class);
        verify(roomRepository).save(captor.capture());
        assertThat(captor.getValue().getStatus()).isEqualTo("FINISHED");
    }

    // -------------------------------------------------------------------------
    // cancelRoom — non-creator
    // -------------------------------------------------------------------------

    @Test
    void cancelRoom_byNonCreator_throws403() {
        Long roomId = 1L;
        GameRoom room = waitingRoom("CODE02", 10L);
        room.setId(roomId);
        when(roomRepository.findById(roomId)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> roomService.cancelRoom(roomId, 99L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    // -------------------------------------------------------------------------
    // cleanupExpiredRooms
    // -------------------------------------------------------------------------

    @Test
    void cleanupExpiredRooms_marksWaitingRoomsAsExpired() {
        GameRoom r1 = waitingRoom("OLD001", 1L);
        GameRoom r2 = waitingRoom("OLD002", 2L);
        when(roomRepository.findByStatusAndExpiresAtBefore(eq("WAITING"), any(LocalDateTime.class)))
            .thenReturn(List.of(r1, r2));

        roomService.cleanupExpiredRooms();

        assertThat(r1.getStatus()).isEqualTo("EXPIRED");
        assertThat(r2.getStatus()).isEqualTo("EXPIRED");
        verify(roomRepository).saveAll(anyList());
    }

    @Test
    void cleanupExpiredRooms_doesNothingWhenNoExpiredRooms() {
        when(roomRepository.findByStatusAndExpiresAtBefore(eq("WAITING"), any(LocalDateTime.class)))
            .thenReturn(List.of());

        roomService.cleanupExpiredRooms();

        verify(roomRepository, never()).saveAll(any());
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
            .expiresAt(LocalDateTime.now().plusMinutes(10))
            .build();
    }

    private GameRoomPlayer player(Long id, Long roomId, Long userId, Long deckId) {
        return GameRoomPlayer.builder()
            .id(id)
            .roomId(roomId)
            .userId(userId)
            .deckId(deckId)
            .build();
    }
}
