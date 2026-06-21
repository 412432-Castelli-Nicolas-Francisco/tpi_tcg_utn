package ar.edu.utn.frc.tup.piii.game.engine.model;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CardMapperAdditionalTest {

    private ObjectMapper objectMapper;
    private CardMapper mapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        mapper = new CardMapper();
    }

    @Test
    void toInPlay_nonPokemon_throwsIllegalArgument() {
        Card card = Card.builder().id("xy1-96").name("Grass Energy")
                .supertype("Energy").hp("0").build();

        assertThatThrownBy(() -> mapper.toInPlay(card))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("not a Pokemon");
    }

    @Test
    void toInPlay_nullHp_returnsZero() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp(null).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getMaxHp()).isZero();
        assertThat(result.getCurrentHp()).isZero();
    }

    @Test
    void toInPlay_blankHp_returnsZero() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("  ").build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getMaxHp()).isZero();
    }

    @Test
    void toInPlay_nullWeaknessesAndResistances_returnsEmptyLists() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .weaknesses(null).resistances(null).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getWeaknesses()).isEmpty();
        assertThat(result.getResistances()).isEmpty();
    }

    @Test
    void toInPlay_nullAbilities_returnsEmptyList() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100").abilities(null).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAbilities()).isEmpty();
    }

    @Test
    void toInPlay_nullAttacks_returnsEmptyList() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100").attacks(null).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAttacks()).isEmpty();
    }

    @Test
    void toInPlay_nullConvertedRetreatCost_returnsZero() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100").convertedRetreatCost(null).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getRetreatCost()).isZero();
    }

    @Test
    void toInPlay_nullTypes_returnsEmptyList() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100").types(null).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getTypes()).isEmpty();
    }

    @Test
    void toInPlay_nullSubtypes_exAndMegaAreFalse() {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100").subtypes(null).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.isEx()).isFalse();
        assertThat(result.isMega()).isFalse();
    }

    @Test
    void toInPlay_exSubtype_isTrue() {
        Card card = Card.builder().id("xy1-1").name("Test EX")
                .supertype("Pokemon").hp("180")
                .subtypes(List.of("Basic", "EX")).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.isEx()).isTrue();
    }

    @Test
    void toInPlay_megaSubtype_isTrue() {
        Card card = Card.builder().id("xy1-1").name("M Test EX")
                .supertype("Pokemon").hp("220")
                .subtypes(List.of("MEGA")).build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.isMega()).isTrue();
    }

    @Test
    void toDeckView_energyCard_notBasicPokemon() {
        Card card = Card.builder().id("xy1-96").name("Grass Energy")
                .supertype("Energy").subtypes(List.of("Basic")).build();

        DeckCardView result = mapper.toDeckView(card);

        assertThat(result.basicPokemon()).isFalse();
    }

    @Test
    void toDeckView_restoredPokemon_notBasicPokemon() {
        Card card = Card.builder().id("xy1-10").name("Aerodactyl")
                .supertype("Pokemon")
                .subtypes(List.of("Basic", "Restored")).build();

        DeckCardView result = mapper.toDeckView(card);

        assertThat(result.basicPokemon()).isFalse();
    }

    @Test
    void toDeckView_pokemonWithAccent_isBasic() {
        Card card = Card.builder().id("xy1-1").name("Bulbasaur")
                .supertype("Pokémon")
                .subtypes(List.of("Basic")).build();

        DeckCardView result = mapper.toDeckView(card);

        assertThat(result.basicPokemon()).isTrue();
    }

    @Test
    void toInPlay_damageFormula_plus() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .attacks(objectMapper.readTree(
                        "[{\"name\":\"Slash\",\"damage\":\"30+\",\"cost\":[\"Colorless\"],\"convertedEnergyCost\":1}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAttacks()).hasSize(1);
        assertThat(result.getAttacks().get(0).getBaseDamage()).isEqualTo(30);
        assertThat(result.getAttacks().get(0).getDamageType()).isEqualTo(DamageType.PLUS);
    }

    @Test
    void toInPlay_damageFormula_times() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .attacks(objectMapper.readTree(
                        "[{\"name\":\"Fury Swipes\",\"damage\":\"20x\",\"cost\":[\"Colorless\"],\"convertedEnergyCost\":1}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAttacks()).hasSize(1);
        assertThat(result.getAttacks().get(0).getDamageType()).isEqualTo(DamageType.TIMES);
    }

    @Test
    void toInPlay_damageFormula_timesWithMultiplicationSign() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .attacks(objectMapper.readTree(
                        "[{\"name\":\"Fury\",\"damage\":\"20×\",\"cost\":[\"Fire\"],\"convertedEnergyCost\":1}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAttacks().get(0).getDamageType()).isEqualTo(DamageType.TIMES);
    }

    @Test
    void toInPlay_abilityWithOnceDuringYourTurn_isActivated() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .abilities(objectMapper.readTree(
                        "[{\"name\":\"Shady Move\",\"text\":\"Once during your turn, you may move 1 damage counter.\"}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAbilities()).hasSize(1);
        assertThat(result.getAbilities().get(0).isActivated()).isTrue();
        assertThat(result.getAbilities().get(0).isOncePerTurn()).isTrue();
    }

    @Test
    void toInPlay_abilityWithYouMay_isActivated() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .abilities(objectMapper.readTree(
                        "[{\"name\":\"Draw\",\"text\":\"When active, you may draw a card.\"}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAbilities().get(0).isActivated()).isTrue();
    }

    @Test
    void toInPlay_abilityWithoutActivationKeyword_notActivated() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .abilities(objectMapper.readTree(
                        "[{\"name\":\"Body Guard\",\"text\":\"This Pokemon takes 20 less damage.\"}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAbilities().get(0).isActivated()).isFalse();
        assertThat(result.getAbilities().get(0).isOncePerTurn()).isFalse();
    }

    @Test
    void toInPlay_weaknessNodeWithNullType_skipped() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .weaknesses(objectMapper.readTree("[{\"value\":\"x2\"}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getWeaknesses()).isEmpty();
    }

    @Test
    void toInPlay_attackWithNoCost_parsesEmptyCost() throws Exception {
        Card card = Card.builder().id("xy1-1").name("Test")
                .supertype("Pokemon").hp("100")
                .attacks(objectMapper.readTree(
                        "[{\"name\":\"Tackle\",\"damage\":\"10\",\"convertedEnergyCost\":0}]"))
                .build();

        InPlayPokemon result = mapper.toInPlay(card);

        assertThat(result.getAttacks().get(0).getCost()).isEmpty();
    }
}
