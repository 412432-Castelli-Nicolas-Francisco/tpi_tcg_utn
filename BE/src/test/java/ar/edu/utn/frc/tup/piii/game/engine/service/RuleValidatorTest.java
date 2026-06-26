package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.service.DeckValidationService;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tests de la fachada {@link RuleValidator}: verifican que delega correctamente en
 * los validadores reales y que aplica las reglas con comportamiento real (casos
 * legales e ilegales), no delegación vacía.
 */
class RuleValidatorTest {

    private RuleValidator ruleValidator;

    private static final EnergyProfile FIRE_BASIC = new EnergyProfile(
        EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
    private static final EnergyProfile WATER_BASIC = new EnergyProfile(
        EnergyKind.BASIC, List.of("Water"), 1, false, false, 0);

    @BeforeEach
    void setUp() {
        ruleValidator = new RuleValidator(new DeckValidationService());
    }

    // ---- helpers ----

    private Card basicPokemon(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Pokémon").subtypes(List.of("Basic")).build();
    }

    private Card basicEnergy(String id, String name) {
        return Card.builder().id(id).name(name).supertype("Energy").subtypes(List.of("Basic")).build();
    }

    private DeckCard dc(String cardId, int quantity) {
        return DeckCard.builder().cardId(cardId).quantity(quantity).build();
    }

    private Map<String, EnergyProfile> energyProfiles() {
        return Map.of("fire-energy", FIRE_BASIC, "water-energy", WATER_BASIC);
    }

    // ── Reglas de mazo ─────────────────────────────────────────────

    @Test
    void validateDeck_legalDeck_isValidWithNoErrors() {
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deck = List.of(dc("pk1", 1), dc("en1", 59)); // 60, 1 básico
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "en1", fire);

        ValidationResponse result = ruleValidator.validateDeck(deck, cardMap);

        assertThat(result.valid()).isTrue();
        assertThat(result.errors()).isEmpty();
    }

    @Test
    void isDeckLegal_legalDeck_returnsTrue() {
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deck = List.of(dc("pk1", 1), dc("en1", 59));
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "en1", fire);

        assertThat(ruleValidator.isDeckLegal(deck, cardMap)).isTrue();
    }

    @Test
    void isDeckLegal_wrongSize_returnsFalse() {
        Card pikachu = basicPokemon("pk1", "Pikachu");
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deck = List.of(dc("pk1", 1), dc("en1", 58)); // 59
        Map<String, Card> cardMap = Map.of("pk1", pikachu, "en1", fire);

        assertThat(ruleValidator.isDeckLegal(deck, cardMap)).isFalse();
    }

    @Test
    void validateDeck_noBasicPokemon_isInvalid() {
        Card fire = basicEnergy("en1", "Fire Energy");
        List<DeckCard> deck = List.of(dc("en1", 60)); // 60 cartas pero sin básico
        Map<String, Card> cardMap = Map.of("en1", fire);

        ValidationResponse result = ruleValidator.validateDeck(deck, cardMap);

        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).isNotEmpty();
    }

    // ── Reglas de ataque (energía) ─────────────────────────────────

    @Test
    void canAffordAttack_fireEnergyPaysFireCost_returnsTrue() {
        assertThat(ruleValidator.canAffordAttack(
            List.of("Fire"), List.of("fire-energy"), energyProfiles())).isTrue();
    }

    @Test
    void canAffordAttack_fireEnergyCannotPayWaterCost_returnsFalse() {
        assertThat(ruleValidator.canAffordAttack(
            List.of("Water"), List.of("fire-energy"), energyProfiles())).isFalse();
    }

    @Test
    void attackCostShortfall_fullyPaid_returnsZero() {
        assertThat(ruleValidator.attackCostShortfall(
            List.of("Fire"), List.of("fire-energy"), energyProfiles())).isZero();
    }

    @Test
    void attackCostShortfall_unpaid_returnsPositive() {
        assertThat(ruleValidator.attackCostShortfall(
            List.of("Water"), List.of("fire-energy"), energyProfiles())).isPositive();
    }
}
