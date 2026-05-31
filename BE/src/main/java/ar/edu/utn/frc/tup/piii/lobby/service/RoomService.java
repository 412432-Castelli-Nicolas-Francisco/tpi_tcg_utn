package ar.edu.utn.frc.tup.piii.lobby.service;

import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.lobby.dto.RoomResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoom;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoomPlayer;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomPlayerRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.concurrent.locks.Lock;

@Slf4j
@Service
@RequiredArgsConstructor
public class RoomService {

    private static final String CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final int CODE_LENGTH = 6;
    private static final int MAX_CODE_RETRIES = 5;
    private static final long ROOM_TTL_MINUTES = 10L;

    private final GameRoomRepository roomRepository;
    private final GameRoomPlayerRepository roomPlayerRepository;
    private final GameCreationService gameCreationService;
    private final LockRegistry lockRegistry;
    private final SimpMessagingTemplate messagingTemplate;

    @Value("${spring.profiles.active:dev}")
    private String profile;

    private final SecureRandom random = new SecureRandom();

    // -------------------------------------------------------------------------
    // Public API
    // -------------------------------------------------------------------------

    @Transactional
    public RoomResponse createRoom(Long userId, Long deckId) {
        String code = generateUniqueCode();
        GameRoom room = roomRepository.save(GameRoom.builder()
            .creatorId(userId)
            .roomCode(code)
            .status("WAITING")
            .expiresAt(LocalDateTime.now().plusMinutes(ROOM_TTL_MINUTES))
            .build());

        roomPlayerRepository.save(GameRoomPlayer.builder()
            .roomId(room.getId())
            .userId(userId)
            .deckId(deckId)
            .build());

        log.info("Room {} created by user {} (expires at {})", code, userId, room.getExpiresAt());
        return toResponse(room, null);
    }

    @Transactional
    public RoomResponse joinRoom(Long userId, Long deckId, String roomCode) {
        Lock lock = lockRegistry.obtain(profile + ":lock:room:" + roomCode);
        lock.lock();
        try {
            GameRoom room = roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Room not found: " + roomCode));

            validateRoomOpen(room);

            roomPlayerRepository.save(GameRoomPlayer.builder()
                .roomId(room.getId())
                .userId(userId)
                .deckId(deckId)
                .build());

            room.setStatus("ACTIVE");
            roomRepository.save(room);

            List<GameRoomPlayer> players = roomPlayerRepository.findByRoomId(room.getId());
            GameRoomPlayer creator = findCreator(players, room.getCreatorId());
            GameRoomPlayer joiner  = players.stream()
                .filter(p -> !p.getUserId().equals(room.getCreatorId()))
                .findFirst()
                .orElseThrow();

            CreateGameResponse gameResponse = gameCreationService.createGame(
                creator.getUserId(),
                new CreateGameRequest(
                    creator.getDeckId(), "ROOM", null,
                    joiner.getUserId(), joiner.getDeckId(), roomCode
                )
            );

            publishRoomReady(roomCode, gameResponse.gameId(), creator.getUserId(), joiner.getUserId());

            log.info("Room {} is ready — game {} created", roomCode, gameResponse.gameId());
            return toResponse(room, gameResponse.gameId());

        } finally {
            lock.unlock();
        }
    }

    @Transactional(readOnly = true)
    public RoomResponse getRoomByCode(String roomCode) {
        GameRoom room = roomRepository.findByRoomCode(roomCode)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Room not found: " + roomCode));
        return toResponse(room, null);
    }

    @Transactional
    public void cancelRoom(Long roomId, Long userId) {
        GameRoom room = roomRepository.findById(roomId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Room not found: " + roomId));
        if (!room.getCreatorId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Only the room creator can cancel it");
        }
        room.setStatus("FINISHED");
        roomRepository.save(room);
        log.info("Room {} cancelled by creator {}", room.getRoomCode(), userId);
    }

    @Scheduled(fixedRate = 60_000)
    @Transactional
    public void cleanupExpiredRooms() {
        List<GameRoom> expired = roomRepository.findByStatusAndExpiresAtBefore("WAITING", LocalDateTime.now());
        if (expired.isEmpty()) return;
        expired.forEach(r -> r.setStatus("EXPIRED"));
        roomRepository.saveAll(expired);
        log.info("Cleanup: marked {} rooms as EXPIRED", expired.size());
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private String generateUniqueCode() {
        for (int attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
            String code = randomCode();
            if (roomRepository.findByRoomCode(code).isEmpty()) {
                return code;
            }
        }
        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
            "Unable to generate unique room code — please retry");
    }

    private String randomCode() {
        StringBuilder sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            sb.append(CHARS.charAt(random.nextInt(CHARS.length())));
        }
        return sb.toString();
    }

    private void validateRoomOpen(GameRoom room) {
        if ("EXPIRED".equals(room.getStatus()) || room.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "Room has expired");
        }
        if ("ACTIVE".equals(room.getStatus()) || "FINISHED".equals(room.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Room is no longer available");
        }
    }

    private GameRoomPlayer findCreator(List<GameRoomPlayer> players, Long creatorId) {
        return players.stream()
            .filter(p -> p.getUserId().equals(creatorId))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                "Creator player record not found"));
    }

    private void publishRoomReady(String roomCode, Long gameId, Long player1Id, Long player2Id) {
        Map<String, Object> event = Map.of(
            "eventType",  "ROOM_READY",
            "roomCode",   roomCode,
            "gameId",     gameId,
            "timestamp",  LocalDateTime.now().toInstant(ZoneOffset.UTC).toString(),
            "payload",    Map.of("player1Id", player1Id, "player2Id", player2Id)
        );
        messagingTemplate.convertAndSend("/topic/room/" + roomCode, event);

        Map<String, Object> hostEvent = Map.of(
            "eventType", "opponent_joined",
            "data",      Map.of("gameId", gameId)
        );
        messagingTemplate.convertAndSendToUser(player1Id.toString(), "/queue/matchmaking", hostEvent);
    }

    private RoomResponse toResponse(GameRoom room, Long gameId) {
        return new RoomResponse(
            room.getId(),
            room.getRoomCode(),
            room.getStatus(),
            room.getExpiresAt(),
            gameId
        );
    }
}
