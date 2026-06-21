package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StarterDeckFactoryTest {

    @Mock
    private DeckRepository deckRepository;

    @Mock
    private DeckCardRepository deckCardRepository;

    @InjectMocks
    private StarterDeckFactory starterDeckFactory;

    // ---- createAndPersist ----

    @Test
    void createAndPersist_createsThreeDecks() {
        List<Card> allCards = buildCardPool();
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            d.setId(1L);
            return d;
        });

        starterDeckFactory.createAndPersist(5L, allCards);

        verify(deckRepository, times(3)).save(any(Deck.class));
        verify(deckCardRepository, times(3)).saveAll(any());
    }

    @Test
    void createAndPersist_eachDeckIsStarter() {
        List<Card> allCards = buildCardPool();
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            d.setId(1L);
            return d;
        });

        starterDeckFactory.createAndPersist(5L, allCards);

        ArgumentCaptor<Deck> captor = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository, times(3)).save(captor.capture());
        captor.getAllValues().forEach(deck -> {
            assertThat(deck.isStarter()).isTrue();
            assertThat(deck.isFavorite()).isFalse();
            assertThat(deck.getUserId()).isEqualTo(5L);
        });
    }

    @Test
    void createAndPersist_nullUserId_createsSystemStarters() {
        List<Card> allCards = buildCardPool();
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            d.setId(1L);
            return d;
        });

        starterDeckFactory.createAndPersist(null, allCards);

        ArgumentCaptor<Deck> captor = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository, times(3)).save(captor.capture());
        captor.getAllValues().forEach(deck -> assertThat(deck.getUserId()).isNull());
    }

    @Test
    void createAndPersist_deckHas60Cards() {
        List<Card> allCards = buildCardPool();
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            d.setId(1L);
            return d;
        });

        starterDeckFactory.createAndPersist(1L, allCards);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<DeckCard>> captor = ArgumentCaptor.forClass(List.class);
        verify(deckCardRepository, times(3)).saveAll(captor.capture());
        for (List<DeckCard> deckCards : captor.getAllValues()) {
            int total = deckCards.stream().mapToInt(DeckCard::getQuantity).sum();
            assertThat(total).isEqualTo(60);
        }
    }

    @Test
    void createAndPersist_pokemonAndTrainerCardsDoNotExceedFourCopies() {
        List<Card> allCards = buildCardPool();
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            d.setId(1L);
            return d;
        });

        starterDeckFactory.createAndPersist(1L, allCards);

        // Collect all card IDs that are NOT energies
        List<String> energyIds = allCards.stream()
                .filter(c -> "Energy".equalsIgnoreCase(c.getSupertype()))
                .map(Card::getId)
                .toList();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<DeckCard>> captor = ArgumentCaptor.forClass(List.class);
        verify(deckCardRepository, times(3)).saveAll(captor.capture());
        for (List<DeckCard> deckCards : captor.getAllValues()) {
            for (DeckCard dc : deckCards) {
                if (!energyIds.contains(dc.getCardId())) {
                    assertThat(dc.getQuantity())
                            .as("Non-energy card %s should have at most %d copies",
                                    dc.getCardId(), StarterDeckFactory.MAX_COPIES)
                            .isLessThanOrEqualTo(StarterDeckFactory.MAX_COPIES);
                }
            }
        }
    }

    @Test
    void createAndPersist_deckNamesMatchConfigs() {
        List<Card> allCards = buildCardPool();
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            d.setId(1L);
            return d;
        });

        starterDeckFactory.createAndPersist(1L, allCards);

        ArgumentCaptor<Deck> captor = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository, times(3)).save(captor.capture());
        List<String> names = captor.getAllValues().stream().map(Deck::getName).toList();
        assertThat(names).containsExactly(
                "Starter Deck - Grass",
                "Starter Deck - Fire",
                "Starter Deck - Water"
        );
    }

    // ---- repopulateDeck ----

    @Test
    void repopulateDeck_matchingConfig_deletesOldCardsAndCreatesNew() {
        List<Card> allCards = buildCardPool();
        Deck deck = Deck.builder().id(10L).userId(1L).name("Starter Deck - Grass").isStarter(true).build();

        starterDeckFactory.repopulateDeck(deck, allCards);

        verify(deckCardRepository).deleteByDeckId(10L);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<DeckCard>> captor = ArgumentCaptor.forClass(List.class);
        verify(deckCardRepository).saveAll(captor.capture());
        int total = captor.getValue().stream().mapToInt(DeckCard::getQuantity).sum();
        assertThat(total).isEqualTo(60);
    }

    @Test
    void repopulateDeck_noMatchingConfig_skips() {
        List<Card> allCards = buildCardPool();
        Deck deck = Deck.builder().id(10L).userId(1L).name("Custom Deck").isStarter(false).build();

        starterDeckFactory.repopulateDeck(deck, allCards);

        verify(deckCardRepository, never()).deleteByDeckId(any());
        verify(deckCardRepository, never()).saveAll(any());
    }

    @Test
    void repopulateDeck_matchesByTypeFilterSubstring() {
        List<Card> allCards = buildCardPool();
        Deck deck = Deck.builder().id(10L).userId(1L).name("My Fire Deck").isStarter(true).build();

        starterDeckFactory.repopulateDeck(deck, allCards);

        verify(deckCardRepository).deleteByDeckId(10L);
        verify(deckCardRepository).saveAll(any());
    }

    // ---- CONFIGS ----

    @Test
    void configs_hasThreeEntries() {
        assertThat(StarterDeckFactory.CONFIGS).hasSize(3);
    }

    @Test
    void constants_correctValues() {
        assertThat(StarterDeckFactory.TOTAL_CARDS).isEqualTo(60);
        assertThat(StarterDeckFactory.POKEMON_COUNT).isEqualTo(20);
        assertThat(StarterDeckFactory.TRAINER_COUNT).isEqualTo(20);
        assertThat(StarterDeckFactory.MAX_COPIES).isEqualTo(4);
    }

    // ---- helpers ----

    /**
     * Builds a card pool with enough cards to fill starter decks:
     * - 25 Basic Pokemon per type (Grass, Fire, Water) = 75 Pokemon
     * - 25 Trainers (no ACE SPEC)
     * - 3 Basic Energy cards (one per type)
     */
    private List<Card> buildCardPool() {
        List<Card> cards = new ArrayList<>();
        int counter = 1;

        // Basic Pokemon for each type
        for (String type : List.of("Grass", "Fire", "Water")) {
            for (int i = 0; i < 25; i++) {
                cards.add(Card.builder()
                        .id("pkmn-" + counter)
                        .name(type + " Pokemon " + i)
                        .number(String.valueOf(counter))
                        .supertype("Pokémon")
                        .subtypes(List.of("Basic"))
                        .types(List.of(type))
                        .build());
                counter++;
            }
        }

        // Trainers (no ACE SPEC)
        for (int i = 0; i < 25; i++) {
            cards.add(Card.builder()
                    .id("trainer-" + counter)
                    .name("Trainer Card " + i)
                    .number(String.valueOf(counter))
                    .supertype("Trainer")
                    .subtypes(List.of("Item"))
                    .build());
            counter++;
        }

        // Basic energies
        for (String type : List.of("Grass", "Fire", "Water")) {
            cards.add(Card.builder()
                    .id("energy-" + type.toLowerCase())
                    .name(type + " Energy")
                    .number(String.valueOf(counter))
                    .supertype("Energy")
                    .subtypes(List.of("Basic"))
                    .types(List.of(type))
                    .build());
            counter++;
        }

        return cards;
    }
}
