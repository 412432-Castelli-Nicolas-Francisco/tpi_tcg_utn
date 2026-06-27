package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Bootstrap-resilience tests for {@link BotHardDeckSeedRunner}.
 *
 * <p>These are the contract tests that protect the plug-and-play guarantee: from an empty DB
 * (or one in any of the legitimate upgrade states), {@code mvn spring-boot:run} must end with
 * the HARD bot owning the current curated deck — without any manual SQL.
 *
 * <p>Scenarios covered:
 * <ol>
 *   <li>Fresh DB: bot user exists, no decks → seeder creates 60-card deck</li>
 *   <li>Upgrade path: bot has a legacy starter (different name) → seeder soft-deletes legacy,
 *       creates new deck. Legacy deck row stays alive in DB (FK from old games preserved).</li>
 *   <li>Idempotent skip: bot already has deck with current name → seeder does nothing</li>
 *   <li>Catalog mismatch: deck references a card not in the catalog → seeder aborts WITHOUT
 *       mutating anything (no partial state, legacy deck not deleted)</li>
 *   <li>Missing bot user: V50 migration failed → seeder logs warning and exits cleanly</li>
 * </ol>
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class BotHardDeckSeedRunnerTest {

    private static final Long BOT_ID = 3L;
    private static final String CURRENT_DECK_NAME = "HARD - Yveltal Zoroark v2";

    @Mock private UserRepository userRepository;
    @Mock private DeckRepository deckRepository;
    @Mock private DeckCardRepository deckCardRepository;
    @Mock private CardRepository cardRepository;

    @InjectMocks
    private BotHardDeckSeedRunner runner;

    private User botUser;

    @BeforeEach
    void setUp() {
        botUser = new User();
        botUser.setId(BOT_ID);
        when(userRepository.findByUsername("codemon_bot_hard")).thenReturn(Optional.of(botUser));
        // All HARD-deck card IDs default to "exists in catalog" — individual tests can override
        when(cardRepository.findAll()).thenReturn(buildCatalog());
        // Deck.save returns its argument with a synthetic id assigned
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            if (d.getId() == null) d.setId(100L);
            return d;
        });
    }

    // -------------------------------------------------------------------------
    // Scenario 1: Fresh DB → creates deck
    // -------------------------------------------------------------------------

    @Test
    void freshDb_createsDeckWith60Cards() {
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_ID)).thenReturn(List.of());

        runner.run();

        ArgumentCaptor<Deck> deckCaptor = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository).save(deckCaptor.capture());
        assertThat(deckCaptor.getValue().getName()).isEqualTo(CURRENT_DECK_NAME);
        assertThat(deckCaptor.getValue().isStarter()).isTrue();
        assertThat(deckCaptor.getValue().getUserId()).isEqualTo(BOT_ID);

        ArgumentCaptor<DeckCard> cardCaptor = ArgumentCaptor.forClass(DeckCard.class);
        verify(deckCardRepository, times(19)).save(cardCaptor.capture()); // 19 distinct card IDs
        int totalCards = cardCaptor.getAllValues().stream().mapToInt(DeckCard::getQuantity).sum();
        assertThat(totalCards).isEqualTo(60);
    }

    // -------------------------------------------------------------------------
    // Scenario 2: Legacy starter exists → soft-delete + create new
    // -------------------------------------------------------------------------

    @Test
    void legacyStarter_softDeletesAndReplaces() {
        Deck legacy = Deck.builder()
            .id(42L)
            .userId(BOT_ID)
            .name("HARD - Yveltal Darkness") // old name
            .isStarter(true)
            .build();
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_ID)).thenReturn(List.of(legacy));

        runner.run();

        // Legacy was saved with isStarter=false + deletedAt set
        ArgumentCaptor<Deck> savedDecks = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository, times(2)).save(savedDecks.capture());

        Deck legacyAfter = savedDecks.getAllValues().stream()
            .filter(d -> Long.valueOf(42L).equals(d.getId()))
            .findFirst().orElseThrow();
        assertThat(legacyAfter.isStarter()).isFalse();
        assertThat(legacyAfter.getDeletedAt()).isNotNull();

        Deck created = savedDecks.getAllValues().stream()
            .filter(d -> CURRENT_DECK_NAME.equals(d.getName()))
            .findFirst().orElseThrow();
        assertThat(created.isStarter()).isTrue();
        verify(deckCardRepository, times(19)).save(any(DeckCard.class));
    }

    // -------------------------------------------------------------------------
    // Scenario 3: Idempotent — already on current version
    // -------------------------------------------------------------------------

    @Test
    void alreadyOnCurrent_skipsAllMutations() {
        Deck current = Deck.builder()
            .id(7L).userId(BOT_ID).name(CURRENT_DECK_NAME).isStarter(true).build();
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_ID)).thenReturn(List.of(current));

        runner.run();

        verify(deckRepository, never()).save(any(Deck.class));
        verify(deckCardRepository, never()).save(any(DeckCard.class));
    }

    // -------------------------------------------------------------------------
    // Scenario 4: Card missing from catalog → abort, no partial state
    // -------------------------------------------------------------------------

    @Test
    void cardMissingFromCatalog_abortsWithoutMutating() {
        // Drop one card from catalog
        List<Card> partial = buildCatalog().stream()
            .filter(c -> !"xy1-126".equals(c.getId())) // remove Shadow Circle
            .toList();
        when(cardRepository.findAll()).thenReturn(partial);

        Deck legacy = Deck.builder()
            .id(42L).userId(BOT_ID).name("HARD - Yveltal Darkness").isStarter(true).build();
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_ID)).thenReturn(List.of(legacy));

        runner.run();

        // CRITICAL: legacy deck must NOT have been touched, and no new deck created.
        verify(deckRepository, never()).save(any(Deck.class));
        verify(deckCardRepository, never()).save(any(DeckCard.class));
    }

    // -------------------------------------------------------------------------
    // Scenario 5: Bot user missing (V50 migration failed)
    // -------------------------------------------------------------------------

    @Test
    void botUserMissing_exitsCleanly() {
        when(userRepository.findByUsername("codemon_bot_hard")).thenReturn(Optional.empty());

        runner.run();

        verify(deckRepository, never()).findByUserIdAndIsStarterTrue(any());
        verify(deckRepository, never()).save(any(Deck.class));
        verify(deckCardRepository, never()).save(any(DeckCard.class));
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /** Returns all 19 card IDs referenced by the HARD deck, as a minimal catalog. */
    private List<Card> buildCatalog() {
        String[] ids = {
            // Pokémon
            "xy1-79", "xy1-78", "xy1-68", "xy1-72", "xy1-73",
            // Trainers
            "xy1-122", "xy1-127", "xy1-129",
            "xy1-123", "xy1-118", "xy1-124", "xy1-128", "xy1-120", "xy1-116",
            "xy1-121", "xy1-119",
            "xy1-126",
            // Energies
            "xy1-138", "xy1-130"
        };
        return java.util.Arrays.stream(ids)
            .map(id -> Card.builder().id(id).name(id).build())
            .toList();
    }
}
