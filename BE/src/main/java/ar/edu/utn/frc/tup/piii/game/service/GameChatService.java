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
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class GameChatService {

    private static final int MAX_MESSAGE_LENGTH = 200;

    private final GameRepository gameRepository;
    private final GameChatMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final RateLimitService rateLimitService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AfterCommitExecutor afterCommitExecutor;
    private final BotChatService botChatService;

    @Transactional
    public ChatMessageResponse sendHumanMessage(Long gameId, Long userId, String rawMessage) {
        Game game = requireMember(gameId, userId);
        if (!"ACTIVE".equals(game.getStatus()) && !"SETUP".equals(game.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Chat is read-only after the game finishes");
        }
        if (!rateLimitService.isAllowed(
                "game-chat-" + gameId, userId.toString(), 1, 1)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                "Only one chat message per second is allowed");
        }

        String message = sanitize(rawMessage);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "User not found: " + userId));
        ChatMessageResponse response = saveAndPublish(GameChatMessage.builder()
            .gameId(gameId)
            .userId(userId)
            .username(user.getUsername())
            .message(message)
            .messageType("USER")
            .build());
        afterCommitExecutor.execute(() -> botChatService.onHumanMessage(game, message));
        return response;
    }

    @Transactional(readOnly = true)
    public ChatHistoryResponse getHistory(Long gameId, Long userId, int page, int size) {
        requireMember(gameId, userId);
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(50, size));
        Page<GameChatMessage> result = messageRepository.findByGameId(
            gameId,
            PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt", "id"))
        );
        List<GameChatMessage> chronological = new ArrayList<>(result.getContent());
        Collections.reverse(chronological);
        return new ChatHistoryResponse(
            chronological.stream().map(this::toResponse).toList(),
            result.getNumber(),
            result.getSize(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    private ChatMessageResponse saveAndPublish(GameChatMessage message) {
        ChatMessageResponse response = toResponse(messageRepository.save(message));
        afterCommitExecutor.execute(() -> messagingTemplate.convertAndSend(
            "/topic/game/" + message.getGameId() + "/chat", response));
        return response;
    }

    private Game requireMember(Long gameId, Long userId) {
        Game game = gameRepository.findById(gameId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Game not found"));
        if (!userId.equals(game.getPlayer1Id()) && !userId.equals(game.getPlayer2Id())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You are not a player of this game");
        }
        return game;
    }

    private String sanitize(String rawMessage) {
        if (rawMessage == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is required");
        }
        String normalized = Normalizer.normalize(rawMessage, Normalizer.Form.NFKC)
            .replaceAll("[\\p{Cc}&&[^\\r\\n\\t]]", "")
            .replaceAll("\\s+", " ")
            .trim();
        if (normalized.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is required");
        }
        if (normalized.length() > MAX_MESSAGE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Message cannot exceed 200 characters");
        }
        return normalized;
    }

    private ChatMessageResponse toResponse(GameChatMessage message) {
        return new ChatMessageResponse(
            message.getId(),
            message.getGameId(),
            message.getUserId(),
            message.getUsername(),
            message.getMessage(),
            message.getMessageType(),
            message.getCreatedAt()
        );
    }
}
