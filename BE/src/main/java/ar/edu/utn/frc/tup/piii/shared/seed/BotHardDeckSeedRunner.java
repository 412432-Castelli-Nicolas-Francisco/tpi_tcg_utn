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

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * Seeds the curated competitive deck owned by codemon_bot_hard.
 *
 * Yveltal / Yveltal-EX / Zoroark / Sableye mono-Darkness archetype — 60 cards,
 * validated against DeckValidationService rules (R-DECK-01..07).
 *
 * <h3>Idempotency &amp; upgrade path</h3>
 * On every startup the runner checks whether the bot already owns a starter deck with the
 * {@link #DECK_NAME current name}. If yes, skips. Otherwise it soft-deletes any pre-existing
 * starter decks for the bot (e.g. the legacy "HARD - Yveltal Darkness" deck that included
 * unusable Metal-cost Pawniard/Bisharp) and seeds the new one.
 *
 * <p>Soft-delete via {@code deletedAt} keeps the row alive in the DB so historical
 * {@code games.player2_deck_id} FKs remain valid, but {@code @SQLRestriction} on the Deck
 * entity hides it from all future queries.
 *
 * <p>Runs at {@code @Order(4)} — after the card catalog ({@code @Order(1)}) and the starter
 * seeder ({@code @Order(2)}), and explicitly downstream of any other {@code @Order(3)}
 * runners (attack effects, booster packs) so a future runner that touches the card catalog
 * cannot race with this seeder.
 */
@Component
@Order(4)
@Profile("!test")
@Slf4j
@RequiredArgsConstructor
public class BotHardDeckSeedRunner implements CommandLineRunner {

    private static final String BOT_USERNAME = "codemon_bot_hard";

    /**
     * Bump this name whenever the deck composition below changes. The seeder soft-deletes
     * any older starter deck owned by the bot whose name doesn't match this constant.
     */
    private static final String DECK_NAME = "HARD - Yveltal Zoroark v2";

    private static final String DECK_DESCRIPTION =
        "Mono-Darkness competitive deck for HARD bot — Yveltal-EX finisher with Zoroark "
        + "non-EX hitter, Sableye opener, Shadow Circle anti-weakness, Team Flare Grunt disruption.";

    /** Mazo HARD — 60 cartas exactas. Ver bot/MAZO_HARD_YVELTAL_ZOROARK.md para diseño. */
    private static final List<DeckCardSpec> HARD_DECK = List.of(
        // Pokémon (16)
        new DeckCardSpec("xy1-79", 4),   // Yveltal-EX
        new DeckCardSpec("xy1-78", 4),   // Yveltal
        new DeckCardSpec("xy1-68", 2),   // Sableye
        new DeckCardSpec("xy1-72", 3),   // Zorua
        new DeckCardSpec("xy1-73", 3),   // Zoroark
        // Trainers — Supporters (8)
        new DeckCardSpec("xy1-122", 4),  // Professor Sycamore
        new DeckCardSpec("xy1-127", 3),  // Shauna
        new DeckCardSpec("xy1-129", 1),  // Team Flare Grunt
        // Trainers — Items (12)
        new DeckCardSpec("xy1-123", 4),  // Professor's Letter
        new DeckCardSpec("xy1-118", 2),  // Great Ball
        new DeckCardSpec("xy1-124", 2),  // Red Card
        new DeckCardSpec("xy1-128", 2),  // Super Potion
        new DeckCardSpec("xy1-120", 1),  // Max Revive
        new DeckCardSpec("xy1-116", 2),  // Evosoda
        // Trainers — Tools (5)
        new DeckCardSpec("xy1-121", 4),  // Muscle Band
        new DeckCardSpec("xy1-119", 1),  // Hard Charm
        // Trainers — Stadium (2)
        new DeckCardSpec("xy1-126", 2),  // Shadow Circle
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

        List<Deck> existing = deckRepository.findByUserIdAndIsStarterTrue(botId);
        boolean alreadyOnLatest = existing.stream()
            .anyMatch(d -> DECK_NAME.equals(d.getName()));
        if (alreadyOnLatest) {
            log.debug("Bot '{}' already owns deck '{}' — skipping HARD deck seed.",
                BOT_USERNAME, DECK_NAME);
            return;
        }

        // Verify all referenced cards exist in the catalog BEFORE mutating anything.
        Set<String> catalog = cardRepository.findAll().stream()
            .map(c -> c.getId())
            .collect(java.util.stream.Collectors.toSet());
        for (DeckCardSpec spec : HARD_DECK) {
            if (!catalog.contains(spec.cardId)) {
                log.error("HARD deck references unknown card '{}' — aborting seed (no changes applied).",
                    spec.cardId);
                return;
            }
        }

        // Soft-delete any obsolete starter decks (e.g. previous "HARD - Yveltal Darkness").
        // FKs from existing games stay valid; @SQLRestriction hides them from future queries.
        LocalDateTime now = LocalDateTime.now();
        for (Deck obsolete : existing) {
            obsolete.setStarter(false);
            obsolete.setDeletedAt(now);
            deckRepository.save(obsolete);
            log.info("Soft-deleted obsolete HARD deck id={} name='{}' for bot '{}'.",
                obsolete.getId(), obsolete.getName(), BOT_USERNAME);
        }

        Deck deck = deckRepository.save(Deck.builder()
            .userId(botId)
            .name(DECK_NAME)
            .description(DECK_DESCRIPTION)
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
