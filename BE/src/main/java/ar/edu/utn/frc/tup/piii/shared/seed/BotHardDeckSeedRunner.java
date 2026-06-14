package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

/**
 * Seeds the curated competitive deck owned by codemon_bot_hard.
 *
 * Yveltal-EX / Bisharp / Malamar Darkness archetype — 60 cards, validated against
 * DeckValidationService rules (R-DECK-01..07).
 *
 * Idempotent: if the bot user is missing or already owns a starter deck, exits without changes.
 * Runs after StarterDeckSeedRunner (Order 2), so card catalog is guaranteed seeded.
 */
@Component
@Order(3)
@Profile("!test")
@Slf4j
@RequiredArgsConstructor
public class BotHardDeckSeedRunner implements CommandLineRunner {

    private static final String BOT_USERNAME = "codemon_bot_hard";
    private static final String DECK_NAME = "HARD - Yveltal Darkness";

    /** Mazo competitivo HARD — 60 cartas exactas. */
    private static final List<DeckCardSpec> HARD_DECK = List.of(
        // Pokémon (16)
        new DeckCardSpec("xy1-79", 4),  // Yveltal-EX
        new DeckCardSpec("xy1-81", 2),  // Pawniard
        new DeckCardSpec("xy1-82", 2),  // Bisharp
        new DeckCardSpec("xy1-68", 2),  // Sableye
        new DeckCardSpec("xy1-74", 2),  // Inkay
        new DeckCardSpec("xy1-76", 2),  // Malamar
        new DeckCardSpec("xy1-78", 2),  // Yveltal
        // Trainers (28)
        new DeckCardSpec("xy1-122", 4), // Professor Sycamore
        new DeckCardSpec("xy1-127", 3), // Shauna
        new DeckCardSpec("xy1-123", 4), // Professor's Letter
        new DeckCardSpec("xy1-118", 2), // Great Ball
        new DeckCardSpec("xy1-121", 4), // Muscle Band
        new DeckCardSpec("xy1-120", 2), // Max Revive
        new DeckCardSpec("xy1-128", 3), // Super Potion
        new DeckCardSpec("xy1-124", 2), // Red Card
        new DeckCardSpec("xy1-116", 2), // Evosoda
        new DeckCardSpec("xy1-125", 2), // Roller Skates
        // Energies (16)
        new DeckCardSpec("xy1-138", 12), // Darkness Energy
        new DeckCardSpec("xy1-130", 4)   // Double Colorless Energy
    );

    private final UserRepository userRepository;
    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;

    @Override
    @Transactional
    public void run(String... args) {
        Long botId = userRepository.findByUsername(BOT_USERNAME)
            .map(u -> u.getId())
            .orElse(null);
        if (botId == null) {
            log.warn("Bot user '{}' not found — skipping HARD deck seed.", BOT_USERNAME);
            return;
        }

        if (!deckRepository.findByUserIdAndIsStarterTrue(botId).isEmpty()) {
            log.debug("Bot '{}' already has a starter deck — skipping HARD deck seed.", BOT_USERNAME);
            return;
        }

        // Verify all referenced cards exist in the catalog before persisting anything.
        Set<String> catalog = cardRepository.findAll().stream()
            .map(c -> c.getId())
            .collect(java.util.stream.Collectors.toSet());
        for (DeckCardSpec spec : HARD_DECK) {
            if (!catalog.contains(spec.cardId)) {
                log.error("HARD deck references unknown card '{}' — aborting seed.", spec.cardId);
                return;
            }
        }

        Deck deck = deckRepository.save(Deck.builder()
            .userId(botId)
            .name(DECK_NAME)
            .description("Curated competitive deck for HARD bot — Yveltal-EX archetype")
            .isFavorite(true)
            .isStarter(true)
            .build());

        for (DeckCardSpec spec : HARD_DECK) {
            deckCardRepository.save(DeckCard.builder()
                .deckId(deck.getId())
                .cardId(spec.cardId)
                .quantity(spec.quantity)
                .build());
        }

        int total = HARD_DECK.stream().mapToInt(DeckCardSpec::quantity).sum();
        log.info("Seeded HARD deck '{}' (id={}) for bot '{}' with {} cards.",
            DECK_NAME, deck.getId(), BOT_USERNAME, total);
    }

    private record DeckCardSpec(String cardId, int quantity) {}
}
