package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Default GameCreationService implementation.
 *
 * PVE flow:
 *   1. Validate request.
 *   2. Load the human's deck cards.
 *   3. Pick a starter deck for the bot.
 *   4. Persist the Game row (snapshots have an FK to games.id).
 *   5. Delegate to GameEngine.initializeGame().
 *
 * ROOM flow:
 *   1. Validate request (player2Id, player2DeckId, roomCode required).
 *   2. Load both human decks.
 *   3. Persist the Game row with matchType=ROOM and the room code.
 *   4. Delegate to GameEngine.initializeGame().
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GameCreationServiceImpl implements GameCreationService {

    /**
     * Bot personalities allowed by the {@code chk_g_pers} CHECK on the games
     * table. Picked at random on PVE creation so that until the personality
     * affects bot strategy the column is at least populated (and there's no
     * silent flat-default that biases later analytics).
     */
    private static final String[] BOT_PERSONALITIES = {
        "HERNAN", "SANTORO", "RAMIRO", "JOAQUIN", "FABIO", "JUANSE", "MARTIN"
    };

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;
    private final GameRepository gameRepository;
    private final GameEngine gameEngine;
    private final UserRepository userRepository;
    private final CodemonMetrics metrics;
    private final CompetitiveDeckService competitiveDeckService;
    private final BotChatService botChatService;
    private final AfterCommitExecutor afterCommitExecutor;

    private final SecureRandom random = new SecureRandom();

    /** Resolved at startup: difficulty (EASY/MEDIUM/HARD) → bot user id. */
    private Map<String, Long> botUserIdByDifficulty;

    @PostConstruct
    void resolveBotUserIds() {
        botUserIdByDifficulty = new HashMap<>();
        for (String difficulty : new String[]{"EASY", "MEDIUM", "HARD"}) {
            String username = "codemon_bot_" + difficulty.toLowerCase();
            Long id = userRepository.findByUsername(username)
                .map(u -> u.getId())
                .orElseThrow(() -> new IllegalStateException(
                    "Bot user '" + username + "' not found in DB — check Flyway migrations"));
            botUserIdByDifficulty.put(difficulty, id);
        }
        log.info("Bot users resolved: {}", botUserIdByDifficulty);
    }

    @Override
    @Transactional
    public CreateGameResponse createGame(Long userId, CreateGameRequest request) {
        if (request == null || request.deckId() == null || request.matchType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "deckId and matchType are required");
        }

        return switch (request.matchType()) {
            case "PVE"   -> createPveGame(userId, request);
            case "ROOM"  -> createRoomGame(userId, request);
            case "QUEUE" -> createQueueGame(userId, request);
            default      -> throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED,
                "matchType '" + request.matchType() + "' is not supported in this version");
        };
    }

    // -------------------------------------------------------------------------
    // PVE
    // -------------------------------------------------------------------------

    private static final java.util.Set<String> ALLOWED_DIFFICULTIES =
        java.util.Set.of("EASY", "MEDIUM", "HARD");

    private CreateGameResponse createPveGame(Long userId, CreateGameRequest request) {
        String difficulty = request.botDifficulty() != null ? request.botDifficulty() : "EASY";
        if (!ALLOWED_DIFFICULTIES.contains(difficulty)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Unsupported bot difficulty '" + difficulty + "'. Allowed: " + ALLOWED_DIFFICULTIES);
        }
        Long botUserId = botUserIdByDifficulty.get(difficulty);
        Deck humanDeck = loadDeck(request.deckId(), userId);
        List<Card> humanCards = expandDeck(humanDeck.getId());

        List<Deck> botStarters = deckRepository.findByUserIdAndIsStarterTrue(botUserId);
        if (botStarters.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "No decks available for bot difficulty " + difficulty);
        }
        Deck botDeck = botStarters.get(random.nextInt(botStarters.size()));
        List<Card> botCards = expandDeck(botDeck.getId());

        String personality = BOT_PERSONALITIES[random.nextInt(BOT_PERSONALITIES.length)];
        String language = "en".equalsIgnoreCase(request.language()) ? "en" : "es";
        Game game = gameRepository.save(Game.builder()
            .matchType("PVE")
            .player1Id(userId)
            .player1DeckId(humanDeck.getId())
            .player2Id(botUserId)
            .player2DeckId(botDeck.getId())
            .botDifficulty(difficulty)
            .botPersonality(personality)
            .botLanguage(language)
            .status("ACTIVE")
            .turnNumber(0)
            .startedAt(LocalDateTime.now())
            .build());

        gameEngine.initializeGame(game.getId(), userId, botUserId, "PVE", personality, difficulty,
            humanCards, botCards);
        afterCommitExecutor.execute(() -> botChatService.onGameCreated(game));

        metrics.recordGameStarted("PVE");
        log.info("Created PVE game {} for user {} (deck {} vs bot deck {})",
            game.getId(), userId, humanDeck.getId(), botDeck.getId());

        return new CreateGameResponse(game.getId(), game.getStatus());
    }

    // -------------------------------------------------------------------------
    // ROOM
    // -------------------------------------------------------------------------

    private CreateGameResponse createRoomGame(Long userId, CreateGameRequest request) {
        if (request.player2Id() == null || request.player2DeckId() == null || request.roomCode() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "player2Id, player2DeckId, and roomCode are required for ROOM matches");
        }

        Deck player1Deck = competitiveDeckService.requireValidOwnedDeck(userId, request.deckId());
        List<Card> player1Cards = expandDeck(player1Deck.getId());

        Deck player2Deck = competitiveDeckService.requireValidOwnedDeck(
            request.player2Id(), request.player2DeckId());
        List<Card> player2Cards = expandDeck(player2Deck.getId());

        Game game = gameRepository.save(Game.builder()
            .matchType("ROOM")
            .roomCode(request.roomCode())
            .player1Id(userId)
            .player1DeckId(player1Deck.getId())
            .player2Id(request.player2Id())
            .player2DeckId(player2Deck.getId())
            .status("ACTIVE")
            .turnNumber(0)
            .startedAt(LocalDateTime.now())
            .build());

        gameEngine.initializeGame(game.getId(), userId, request.player2Id(), "ROOM",
            player1Cards, player2Cards);

        metrics.recordGameStarted("ROOM");
        log.info("Created ROOM game {} for users {} vs {} (room {})",
            game.getId(), userId, request.player2Id(), request.roomCode());

        return new CreateGameResponse(game.getId(), game.getStatus());
    }

    // -------------------------------------------------------------------------
    // QUEUE
    // -------------------------------------------------------------------------

    private CreateGameResponse createQueueGame(Long userId, CreateGameRequest request) {
        if (request.player2Id() == null || request.player2DeckId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "player2Id and player2DeckId are required for QUEUE matches");
        }

        Deck player1Deck = competitiveDeckService.requireValidOwnedDeck(userId, request.deckId());
        List<Card> player1Cards = expandDeck(player1Deck.getId());

        Deck player2Deck = competitiveDeckService.requireValidOwnedDeck(
            request.player2Id(), request.player2DeckId());
        List<Card> player2Cards = expandDeck(player2Deck.getId());

        Game game = gameRepository.save(Game.builder()
            .matchType("QUEUE")
            .player1Id(userId)
            .player1DeckId(player1Deck.getId())
            .player2Id(request.player2Id())
            .player2DeckId(player2Deck.getId())
            .status("ACTIVE")
            .turnNumber(0)
            .startedAt(LocalDateTime.now())
            .build());

        gameEngine.initializeGame(game.getId(), userId, request.player2Id(), "QUEUE",
            player1Cards, player2Cards);

        metrics.recordGameStarted("QUEUE");
        log.info("Created QUEUE game {} for users {} vs {}",
            game.getId(), userId, request.player2Id());

        return new CreateGameResponse(game.getId(), game.getStatus());
    }

    // -------------------------------------------------------------------------
    // Shared helpers
    // -------------------------------------------------------------------------

    private Deck loadDeck(Long deckId, Long userId) {
        Deck deck = deckRepository.findById(deckId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Deck not found: " + deckId));
        if (deck.getUserId() != null && !deck.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Deck does not belong to this user");
        }
        return deck;
    }

    List<Card> expandDeck(Long deckId) {
        List<DeckCard> entries = deckCardRepository.findByDeckId(deckId);
        if (entries.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Deck " + deckId + " has no cards");
        }
        List<String> cardIds = entries.stream().map(DeckCard::getCardId).distinct().toList();
        Map<String, Card> byId = new HashMap<>();
        cardRepository.findAllById(cardIds).forEach(c -> byId.put(c.getId(), c));

        List<Card> flat = new ArrayList<>();
        for (DeckCard dc : entries) {
            Card card = byId.get(dc.getCardId());
            if (card == null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Card " + dc.getCardId() + " referenced by deck " + deckId + " not found");
            }
            for (int i = 0; i < dc.getQuantity(); i++) {
                flat.add(card);
            }
        }
        return flat;
    }
}
