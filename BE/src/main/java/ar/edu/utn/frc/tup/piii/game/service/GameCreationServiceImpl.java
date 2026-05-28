package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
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
 *   1. Validate request (PVE only for now; non-PVE → 501).
 *   2. Load the human's deck cards (expanded to N copies per DeckCard.quantity).
 *   3. Pick a starter deck for the bot (random across starters).
 *   4. Persist the Game row first (snapshots have an FK to games.id).
 *   5. Delegate to GameEngine.initializeGame() which writes the first snapshot.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GameCreationServiceImpl implements GameCreationService {

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;
    private final GameRepository gameRepository;
    private final GameEngine gameEngine;
    private final UserRepository userRepository;

    private final SecureRandom random = new SecureRandom();
    private Long botUserId;

    @PostConstruct
    void resolveBotUserId() {
        botUserId = userRepository.findByUsername("codemon_bot")
            .map(u -> u.getId())
            .orElseThrow(() -> new IllegalStateException(
                "Bot user 'codemon_bot' not found in DB — check Flyway migrations"));
        log.info("Bot user resolved: id={}", botUserId);
    }

    @Override
    @Transactional
    public CreateGameResponse createGame(Long userId, CreateGameRequest request) {
        validateRequest(request);

        // 1. Human deck
        Deck humanDeck = deckRepository.findById(request.deckId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Deck not found: " + request.deckId()));
        if (humanDeck.getUserId() != null && !humanDeck.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Deck does not belong to this user");
        }
        List<Card> humanCards = expandDeck(humanDeck.getId());

        // 2. Bot deck — random starter
        List<Deck> starters = deckRepository.findByIsStarterTrueAndUserIdIsNull();
        if (starters.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "No starter decks available for the bot");
        }
        Deck botDeck = starters.get(random.nextInt(starters.size()));
        List<Card> botCards = expandDeck(botDeck.getId());

        // 3. Persist Game row first — snapshots FK to games.id
        Game game = gameRepository.save(Game.builder()
            .matchType("PVE")
            .player1Id(userId)
            .player1DeckId(humanDeck.getId())
            .player2Id(botUserId)
            .player2DeckId(botDeck.getId())
            .botDifficulty(request.botDifficulty() != null ? request.botDifficulty() : "EASY")
            .status("ACTIVE")
            .turnNumber(0)
            .startedAt(LocalDateTime.now())
            .build());

        // 4. Initialise engine — writes the first snapshot
        gameEngine.initializeGame(game.getId(), userId, botUserId, "PVE",
            humanCards, botCards);

        log.info("Created PVE game {} for user {} (deck {} vs bot deck {})",
            game.getId(), userId, humanDeck.getId(), botDeck.getId());

        return new CreateGameResponse(game.getId(), game.getStatus());
    }

    // -------------------------------------------------------------------------

    private void validateRequest(CreateGameRequest request) {
        if (request == null || request.deckId() == null || request.matchType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "deckId and matchType are required");
        }
        if (!"PVE".equals(request.matchType())) {
            throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED,
                "Only PVE matches are supported in this version");
        }
    }

    /**
     * Expand DeckCard rows of a deck into a flat {@code List<Card>} with one
     * entry per copy (a card with quantity=3 appears three times).
     */
    private List<Card> expandDeck(Long deckId) {
        List<DeckCard> entries = deckCardRepository.findByDeckId(deckId);
        if (entries.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Deck " + deckId + " has no cards");
        }
        // Batch-load all distinct cards then duplicate per quantity.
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
