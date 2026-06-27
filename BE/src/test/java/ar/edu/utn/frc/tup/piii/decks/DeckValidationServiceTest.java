package ar.edu.utn.frc.tup.piii.decks;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.service.DeckValidationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DeckValidationServiceTest {

    private DeckValidationService service;

    @BeforeEach
    void setUp() {
        service = new DeckValidationService();
    }

    // ---- helpers ----

    private Card basicPokemon(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Pokémon").subtypes(List.of("Basic")).build();
    }

    private Card restoredPokemon(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Pokémon").subtypes(List.of("Restored")).build();
    }

    private Card basicEnergy(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Energy").subtypes(List.of("Basic")).build();
    }

    private Card specialEnergy(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Energy").subtypes(List.of("Special")).build();
    }

    private Card aceSpecCard(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Trainer").subtypes(List.of("ACE SPEC")).build();
    }

    private Card trainerCard(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Trainer").subtypes(List.of("Supporter")).build();
    }

    private DeckCard dc(String cardId, int quantity) {
        return DeckCard.builder().cardId(cardId).quantity(quantity).build();
    }

    // ---- R-DECK-01: exactly 60 cards ----

    @Test
    void validate_59Cards_returnsDeckSizeError() {
        // Given
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 1), dc("en1", 58)); // 59 total
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).anyMatch(e -> e.contains("59") || e.contains("60"));
    }

    @Test
    void validate_61Cards_returnsDeckSizeError() {
        // Given
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 1), dc("en1", 60)); // 61 total
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).anyMatch(e -> e.contains("61") || e.contains("60"));
    }

    // ---- R-DECK-02: at least 1 Basic Pokemon ----

    @Test
    void validate_noBasicPokemon_returnsBasicPokemonError() {
        // Given: 60 basic energies, no Pokemon at all
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("en1", 60));
        Map<String, Card> cardMap = Map.of("en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).anyMatch(e -> e.toUpperCase().contains("BASIC") || e.toUpperCase().contains("POKEMON"));
    }

    @Test
    void validate_onlyRestoredPokemon_returnsBasicPokemonError() {
        // Given: Restored Pokemon must not satisfy the Basic Pokemon requirement (R-RESTORED-03)
        Card restored = restoredPokemon("rk1", "Archeops");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("rk1", 1), dc("en1", 59));
        Map<String, Card> cardMap = Map.of("rk1", restored, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).anyMatch(e -> e.toUpperCase().contains("BASIC") || e.toUpperCase().contains("POKEMON"));
    }

    // ---- R-DECK-03: max 4 copies per name ----

    @Test
    void validate_5CopiesOfPikachu_returnsCopyLimitError() {
        // Given: 5 Pikachus (above 4-copy limit) + 55 basic energies = 60
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 5), dc("en1", 55));
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).anyMatch(e -> e.contains("Pikachu") && (e.contains("5") || e.contains("4")));
    }

    // ---- R-DECK-04: basic energies are unlimited ----

    @Test
    void validate_10BasicEnergiesOfSameName_isValid() {
        // Given: 10 copies of "Fire Energy" must not trigger copy-limit (basic energies are unlimited)
        // 1 pikachu + 10 fire energy + 49 water energy = 60
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card fire = basicEnergy("en1", "Fire Energy");
        Card water = basicEnergy("en2", "Water Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 1), dc("en1", 10), dc("en2", 49));
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "en1", fire, "en2", water);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isTrue();
        assertThat(result.errors()).isEmpty();
    }

    // ---- R-DECK-05: max 1 ACE SPEC ----

    @Test
    void validate_2AceSpecCards_returnsAceSpecError() {
        // Given: 2 ACE SPEC cards (limit is 1) + 1 basic Pokemon + 57 basic energies = 60
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card ace = aceSpecCard("ace1", "Computer Search");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 1), dc("ace1", 2), dc("en1", 57));
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "ace1", ace, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).anyMatch(e -> e.toUpperCase().contains("ACE"));
    }

    @Test
    void validate_1AceSpecCard_doesNotTriggerAceSpecError() {
        // Given: exactly 1 ACE SPEC is allowed — 1 pikachu + 1 ace spec + 58 basic energies = 60
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card ace = aceSpecCard("ace1", "Computer Search");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 1), dc("ace1", 1), dc("en1", 58));
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "ace1", ace, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isTrue();
        assertThat(result.errors()).isEmpty();
    }

    // ---- Special energies respect the general 4-copy-per-name limit ----

    @Test
    void validate_5SpecialEnergiesOfSameName_returnsError() {
        // Given: 5 "Double Colorless Energy" (Special Energy, subject to copy limit) + 1 basic Pokemon + 54 basic energies = 60
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card dce = specialEnergy("se1", "Double Colorless Energy");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 1), dc("se1", 5), dc("en1", 54));
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "se1", dce, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).anyMatch(e ->
            e.startsWith("TOO_MANY_COPIES") && e.contains("Double Colorless Energy"));
    }

    @Test
    void validate_4RainbowAnd4DoubleColorless_isValid() {
        // Different Special Energy names have independent four-copy limits.
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card rainbow = specialEnergy("se1", "Rainbow Energy");
        Card dce = specialEnergy("se2", "Double Colorless Energy");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(
            dc("pk1", 1), dc("se1", 4), dc("se2", 4), dc("en1", 51));
        Map<String, Card> cardMap = Map.of(
            "pk1", pikachu, "se1", rainbow, "se2", dce, "en1", fire);

        ValidationResponse result = service.validate(deckCards, cardMap);

        assertThat(result.valid()).isTrue();
        assertThat(result.errors()).isEmpty();
    }

    // ---- Multiple errors accumulate ----

    @Test
    void validate_3DistinctErrors_returnsAllErrors() {
        // Given: triggers R-DECK-01 (59 cards), R-DECK-02 (no Basic Pokemon), R-DECK-03 (5 copies of trainer)
        // 5 "Professor Oak" + 54 fire energy = 59 cards
        Card professor = trainerCard("tr1", "Professor Oak");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("tr1", 5), dc("en1", 54));
        Map<String, Card> cardMap = Map.of("tr1", professor, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).hasSizeGreaterThanOrEqualTo(3);
    }

    // ---- Happy path ----

    @Test
    void validate_validDeck_returnsValidWithNoErrors() {
        // Given: 1 basic Pokemon + 4 trainers + 55 basic energies = 60 — all rules satisfied
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card professor = trainerCard("tr1", "Professor Oak");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deckCards = List.of(dc("pk1", 1), dc("tr1", 4), dc("en1", 55));
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "tr1", professor, "en1", fire);

        // When
        ValidationResponse result = service.validate(deckCards, cardMap);

        // Then
        assertThat(result.valid()).isTrue();
        assertThat(result.errors()).isEmpty();
    }
}
