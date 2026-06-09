package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.game.dto.ChatMessageResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.adapter.observer.GameEventApplicationEvent;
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
            "WELCOME", List.of("I'm Hernan. Let's see what your deck can do.", "Hernan here. No shortcuts."),
            "GAME_START", List.of("Let's see what your deck can do.", "No shortcuts. Play clean."),
            "ATTACK_DECLARED", List.of("That should leave a mark.", "Your move."),
            "POKEMON_KO", List.of("One down.", "The board is changing."),
            "GAME_OVER", List.of("Good game.", "The result speaks for itself."),
            "REPLY", List.of("Focus on the board.", "I heard you. Keep playing.")
        ),
        "SANTORO", Map.of(
            "WELCOME", List.of("Santoro. I hope you brought a plan.", "Professor Santoro is ready."),
            "GAME_START", List.of("A fine duel begins.", "Show me your best line."),
            "ATTACK_DECLARED", List.of("A calculated strike.", "Exactly as planned."),
            "POKEMON_KO", List.of("A decisive exchange.", "Pressure creates mistakes."),
            "GAME_OVER", List.of("Well played.", "Every match teaches something."),
            "REPLY", List.of("Words are cheap; turns are precious.", "An interesting observation.")
        ),
        "RAMIRO", Map.of(
            "WELCOME", List.of("Ramiro here. Ready or not!", "Hey, I'm Ramiro. This will be fun."),
            "GAME_START", List.of("Ready or not, here we go!", "This will be fun."),
            "ATTACK_DECLARED", List.of("Boom!", "Let's turn up the pressure."),
            "POKEMON_KO", List.of("That's a knockout!", "What a swing!"),
            "GAME_OVER", List.of("What a match!", "Run it back sometime."),
            "REPLY", List.of("Less typing, more battling!", "I like the confidence.")
        ),
        "JOAQUIN", Map.of(
            "WELCOME", List.of("Joaquin here. I already mapped out the match.", "I'm Joaquin. Let's test your plan."),
            "GAME_START", List.of("I already mapped out the first turns.", "Let's test your game plan."),
            "ATTACK_DECLARED", List.of("The numbers favor this move.", "That line was worth the risk."),
            "POKEMON_KO", List.of("The calculation checks out.", "One variable removed."),
            "GAME_OVER", List.of("Analysis complete.", "Now we know which plan worked."),
            "REPLY", List.of("Interesting. I will factor that in.", "Keep talking; I am taking notes.")
        ),
        "FABIO", Map.of(
            "WELCOME", List.of("Fabio here. No warm-up.", "I'm Fabio, and I came to win."),
            "GAME_START", List.of("No warm-up. Let's battle.", "I came here to win."),
            "ATTACK_DECLARED", List.of("Full pressure!", "You will have to answer that."),
            "POKEMON_KO", List.of("That's how you take control!", "Keep up with the pace."),
            "GAME_OVER", List.of("That was intense.", "Leave everything on the board."),
            "REPLY", List.of("Save the excuses for after the match.", "Good. Now prove it.")
        ),
        "JUANSE", Map.of(
            "WELCOME", List.of("Juanse here. Let's enjoy the match.", "I'm Juanse. Have a good game."),
            "GAME_START", List.of("Take it easy and enjoy the match.", "Let's have a good game."),
            "ATTACK_DECLARED", List.of("Let's see where this goes.", "Nothing personal, just the play."),
            "POKEMON_KO", List.of("That turned out well.", "Good exchange."),
            "GAME_OVER", List.of("Good game. That was fun.", "Nice match, see you next time."),
            "REPLY", List.of("All good over here.", "Fair point. Let's keep playing.")
        ),
        "MARTIN", Map.of(
            "WELCOME", List.of("Martin here. Stay focused.", "I'm Martin. Every turn matters."),
            "GAME_START", List.of("Stay focused. Every turn matters.", "Let's play this one properly."),
            "ATTACK_DECLARED", List.of("Commit to the move.", "No hesitation now."),
            "POKEMON_KO", List.of("Clean execution.", "That is how you close an exchange."),
            "GAME_OVER", List.of("Solid match from start to finish.", "Review the game and come back stronger."),
            "REPLY", List.of("Keep your attention on the board.", "Talk less, think one turn ahead.")
        )
    );

    private final GameRepository gameRepository;
    private final GameChatMessageRepository messageRepository;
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

    public void onGameCreated(Game game) {
        if ("PVE".equals(game.getMatchType())) {
            schedule(game, "WELCOME");
        }
    }

    private void schedule(Game game, String trigger) {
        String personality = game.getBotPersonality() == null
            ? "HERNAN" : game.getBotPersonality();
        List<String> options = phrasesFor(personality, trigger);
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

    static List<String> phrasesFor(String personality, String trigger) {
        return PHRASES.getOrDefault(personality, PHRASES.get("HERNAN")).get(trigger);
    }

    private void sendBotMessage(Game game, String message) {
        Long botUserId = game.getPlayer2Id();
        String username = displayName(game.getBotPersonality());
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

    static String displayName(String personality) {
        if (personality == null || personality.isBlank()) {
            return "Codemon Bot";
        }
        return switch (personality) {
            case "JOAQUIN" -> "Joaquin";
            case "MARTIN" -> "Martin";
            default -> personality.substring(0, 1)
                + personality.substring(1).toLowerCase();
        };
    }
}
