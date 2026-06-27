package ar.edu.utn.frc.tup.piii.lobby.service;

import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.lobby.dto.RoomMemberResponse;
import ar.edu.utn.frc.tup.piii.lobby.dto.RoomResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoom;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoomPlayer;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomPlayerRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomRepository;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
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
import java.util.LinkedHashMap;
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
    private final CompetitiveDeckService competitiveDeckService;
    private final LockRegistry lockRegistry;
    private final SimpMessagingTemplate messagingTemplate;
    private final AfterCommitExecutor afterCommitExecutor;

    @Value("${spring.profiles.active:dev}")
    private String profile;

    private final SecureRandom random = new SecureRandom();

    @Transactional
    public RoomResponse createRoom(Long userId, Long deckId) {
        competitiveDeckService.requireValidOwnedDeck(userId, deckId);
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
            .ready(false)
            .build());

        RoomResponse response = toResponse(room);
        publishAfterCommit("ROOM_STATE_CHANGED", response);
        log.info("Room {} created by user {} (expires at {})", code, userId, room.getExpiresAt());
        return response;
    }

    @Transactional
    public RoomResponse joinRoom(Long userId, Long deckId, String rawRoomCode) {
        String roomCode = normalizeCode(rawRoomCode);
        Lock lock = roomLock(roomCode);
        lock.lock();
        try {
            GameRoom room = requireRoom(roomCode);
            validateRoomOpen(room);
            if (room.getCreatorId().equals(userId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Room creator is already a member");
            }
            if (roomPlayerRepository.existsByRoomIdAndUserId(room.getId(), userId)) {
                return toResponse(room);
            }
            if (roomPlayerRepository.countByRoomId(room.getId()) >= room.getMaxPlayers()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Room is full");
            }
            competitiveDeckService.requireValidOwnedDeck(userId, deckId);
            roomPlayerRepository.save(GameRoomPlayer.builder()
                .roomId(room.getId())
                .userId(userId)
                .deckId(deckId)
                .ready(false)
                .build());

            RoomResponse response = toResponse(room);
            publishAfterCommit("ROOM_STATE_CHANGED", response);
            log.info("User {} joined room {}", userId, roomCode);
            return response;
        } finally {
            lock.unlock();
        }
    }

    @Transactional
    public RoomResponse markReady(Long userId, String rawRoomCode) {
        String roomCode = normalizeCode(rawRoomCode);
        Lock lock = roomLock(roomCode);
        lock.lock();
        try {
            GameRoom room = requireRoom(roomCode);
            if ("ACTIVE".equals(room.getStatus()) && room.getGameId() != null) {
                return toResponse(room);
            }
            validateRoomOpen(room);
            List<GameRoomPlayer> players = roomPlayerRepository.findByRoomId(room.getId());
            if (players.size() != room.getMaxPlayers()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Both players must join before marking ready");
            }
            GameRoomPlayer member = players.stream()
                .filter(player -> player.getUserId().equals(userId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You are not a member of this room"));
            competitiveDeckService.requireValidOwnedDeck(member.getUserId(), member.getDeckId());
            if (!member.isReady()) {
                member.setReady(true);
                roomPlayerRepository.save(member);
            }

            players = roomPlayerRepository.findByRoomId(room.getId());
            if (players.stream().allMatch(GameRoomPlayer::isReady)) {
                createRoomGame(room, players);
            }

            RoomResponse response = toResponse(room);
            publishAfterCommit(room.getGameId() == null ? "ROOM_STATE_CHANGED" : "ROOM_READY", response);
            return response;
        } finally {
            lock.unlock();
        }
    }

    @Transactional(readOnly = true)
    public RoomResponse getRoomByCode(Long userId, String rawRoomCode) {
        GameRoom room = requireRoom(normalizeCode(rawRoomCode));
        if (!roomPlayerRepository.existsByRoomIdAndUserId(room.getId(), userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You are not a member of this room");
        }
        return toResponse(room);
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
        if ("ACTIVE".equals(room.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "An active room cannot be cancelled");
        }
        room.setStatus("FINISHED");
        roomRepository.save(room);
        RoomResponse response = toResponse(room);
        publishAfterCommit("ROOM_CANCELLED", response);
        log.info("Room {} cancelled by creator {}", room.getRoomCode(), userId);
    }

    @Scheduled(fixedRate = 60_000)
    @Transactional
    public void cleanupExpiredRooms() {
        List<GameRoom> expired = roomRepository.findByStatusAndExpiresAtBefore(
            "WAITING", LocalDateTime.now());
        if (expired.isEmpty()) {
            return;
        }
        expired.forEach(room -> room.setStatus("EXPIRED"));
        roomRepository.saveAll(expired);
        expired.forEach(room -> publishAfterCommit("ROOM_EXPIRED", toResponse(room)));
        log.info("Cleanup: marked {} rooms as EXPIRED", expired.size());
    }

    private void createRoomGame(GameRoom room, List<GameRoomPlayer> players) {
        if (room.getGameId() != null) {
            return;
        }
        GameRoomPlayer creator = players.stream()
            .filter(player -> player.getUserId().equals(room.getCreatorId()))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                "Creator player record not found"));
        GameRoomPlayer joiner = players.stream()
            .filter(player -> !player.getUserId().equals(room.getCreatorId()))
            .findFirst()
            .orElseThrow();

        CreateGameResponse game = gameCreationService.createGame(
            creator.getUserId(),
            new CreateGameRequest(
                creator.getDeckId(), "ROOM", null,
                joiner.getUserId(), joiner.getDeckId(), room.getRoomCode(), null
            )
        );
        room.setGameId(game.gameId());
        room.setStatus("ACTIVE");
        roomRepository.save(room);
        log.info("Room {} ready; game {} created", room.getRoomCode(), game.gameId());
    }

    private GameRoom requireRoom(String roomCode) {
        return roomRepository.findByRoomCode(roomCode)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Room not found: " + roomCode));
    }

    private void validateRoomOpen(GameRoom room) {
        if ("EXPIRED".equals(room.getStatus()) || room.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "Room has expired");
        }
        if ("ACTIVE".equals(room.getStatus()) || "FINISHED".equals(room.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Room is no longer available");
        }
    }

    private RoomResponse toResponse(GameRoom room) {
        List<RoomMemberResponse> members = roomPlayerRepository.findByRoomId(room.getId()).stream()
            .map(player -> new RoomMemberResponse(player.getUserId(), player.isReady()))
            .toList();
        return new RoomResponse(
            room.getId(),
            room.getRoomCode(),
            room.getStatus(),
            room.getExpiresAt(),
            room.getGameId(),
            members
        );
    }

    private void publishAfterCommit(String eventType, RoomResponse room) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("eventType", eventType);
        event.put("timestamp", LocalDateTime.now().toInstant(ZoneOffset.UTC).toString());
        event.put("payload", room);
        afterCommitExecutor.execute(() ->
            messagingTemplate.convertAndSend("/topic/room/" + room.code(), event));
    }

    private Lock roomLock(String roomCode) {
        return lockRegistry.obtain(profile + ":lock:room:" + roomCode);
    }

    private String normalizeCode(String code) {
        return code == null ? "" : code.trim().toUpperCase();
    }

    private String generateUniqueCode() {
        for (int attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
            String code = randomCode();
            if (roomRepository.findByRoomCode(code).isEmpty()) {
                return code;
            }
        }
        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
            "Unable to generate unique room code; please retry");
    }

    private String randomCode() {
        StringBuilder result = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            result.append(CHARS.charAt(random.nextInt(CHARS.length())));
        }
        return result.toString();
    }
}
