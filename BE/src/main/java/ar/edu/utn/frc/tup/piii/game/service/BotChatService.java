package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.dto.ChatMessageResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.observer.GameEventApplicationEvent;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.entity.GameChatMessage;
import ar.edu.utn.frc.tup.piii.game.repository.GameChatMessageRepository;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class BotChatService {

    private static final Map<String, Map<String, List<String>>> PHRASES = Map.of(
        "HERNAN", Map.of(
            "GAME_START", List.of("Let's see what your deck can do.", "No shortcuts. Play clean."),
            "ATTACK_DECLARED", List.of("That should leave a mark.", "Your move."),
            "POKEMON_KO", List.of("One down.", "The board is changing."),
            "GAME_OVER", List.of("Good game.", "The result speaks for itself."),
            "REPLY", List.of("Focus on the board.", "I heard you. Keep playing.")
        ),
        "SANTORO", Map.of(
            "GAME_START", List.of("A fine duel begins.", "Show me your best line."),
            "ATTACK_DECLARED", List.of("A calculated strike.", "Exactly as planned."),
            "POKEMON_KO", List.of("A decisive exchange.", "Pressure creates mistakes."),
            "GAME_OVER", List.of("Well played.", "Every match teaches something."),
            "REPLY", List.of("Words are cheap; turns are precious.", "An interesting observation.")
        ),
        "RAMIRO", Map.of(
            "GAME_START", List.of("Ready or not, here we go!", "This will be fun."),
            "ATTACK_DECLARED", List.of("Boom!", "Let's turn up the pressure."),
            "POKEMON_KO", List.of("That's a knockout!", "What a swing!"),
            "GAME_OVER", List.of("What a match!", "Run it back sometime."),
            "REPLY", List.of("Less typing, more battling!", "I like the confidence.")
        )
    );

    private final GameRepository gameRepository;
    private final GameChatMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final RateLimitService rateLimitService;
    private final TaskScheduler taskScheduler;
    private final SimpMessagingTemplate messagingTemplate;
    private final AfterCommitExecutor afterCommitExecutor;

    @EventListener
    public void onGameEvent(GameEventApplicationEvent applicationEvent) {
        GameEvent event = applicationEvent.getGameEvent();
        if (!List.of("GAME_START", "ATTACK_DECLARED", "POKEMON_KO", "GAME_OVER")
                .contains(event.getEventType())) {
            return;
        }
        gameRepository.findById(event.getGameId())
            .filter(game -> "PVE".equals(game.getMatchType()))
            .ifPresent(game -> schedule(game, event.getEventType()));
    }

    public void onHumanMessage(Game game) {
        if (!"PVE".equals(game.getMatchType())
                || ThreadLocalRandom.current().nextInt(100) >= 30
                || !rateLimitService.isAllowed(
                    "bot-chat-reply", game.getId().toString(), 1, 15)) {
            return;
        }
        schedule(game, "REPLY");
    }

    private void schedule(Game game, String trigger) {
        String personality = game.getBotPersonality() == null
            ? "HERNAN" : game.getBotPersonality();
        List<String> options = PHRASES.getOrDefault(personality, PHRASES.get("HERNAN"))
            .get(trigger);
        if (options == null || options.isEmpty()) {
            return;
        }
        String message = options.get(ThreadLocalRandom.current().nextInt(options.size()));
        long delaySeconds = ThreadLocalRandom.current().nextLong(1, 4);
        taskScheduler.schedule(
            () -> gameRepository.findById(game.getId())
                .ifPresent(current -> sendBotMessage(current, message)),
            Instant.now().plusSeconds(delaySeconds)
        );
    }

    private void sendBotMessage(Game game, String message) {
        Long botUserId = game.getPlayer2Id();
        String username = userRepository.findById(botUserId)
            .map(User::getUsername)
            .orElse("Codemon Bot");
        GameChatMessage saved = messageRepository.save(GameChatMessage.builder()
            .gameId(game.getId())
            .userId(botUserId)
            .username(username)
            .message(message)
            .messageType("BOT")
            .build());
        ChatMessageResponse response = new ChatMessageResponse(
            saved.getId(),
            saved.getGameId(),
            saved.getUserId(),
            saved.getUsername(),
            saved.getMessage(),
            saved.getMessageType(),
            saved.getCreatedAt()
        );
        afterCommitExecutor.execute(() -> messagingTemplate.convertAndSend(
            "/topic/game/" + game.getId() + "/chat", response));
    }
}
