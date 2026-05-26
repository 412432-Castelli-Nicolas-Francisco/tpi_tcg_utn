package ar.edu.utn.frc.tup.piii.game.engine.model;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class CardMapperTest {

    private ObjectMapper objectMapper;
    private CardMapper mapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        mapper = new CardMapper();
    }

    @Test
    void maps_pokemon_card_to_in_play_model() throws Exception {
        // Given
        Card card = Card.builder()
            .id("xy1-85")
            .name("Aegislash")
            .supertype("Pokémon")
            .subtypes(List.of("Stage 2"))
            .hp("140")
            .types(List.of("Metal"))
            .weaknesses(objectMapper.readTree("[{\"type\":\"Fire\",\"value\":\"×2\"}]"))
            .resistances(objectMapper.readTree("[{\"type\":\"Psychic\",\"value\":\"-20\"}]"))
            .attacks(objectMapper.readTree("""
                [{"cost":["Metal","Metal","Colorless","Colorless"],"name":"Buster Swing","text":"This attack's damage isn't affected by Resistance.","damage":"120","convertedEnergyCost":4}]
                """))
            .convertedRetreatCost(3)
            .evolvesFrom("Doublade")
            .build();

        // When
        InPlayPokemon result = mapper.toInPlay(card);

        // Then
        assertThat(result.getInstanceId()).isNotBlank();
        assertThat(result.getCardId()).isEqualTo("xy1-85");
        assertThat(result.getMaxHp()).isEqualTo(140);
        assertThat(result.getCurrentHp()).isEqualTo(140);
        assertThat(result.getWeaknesses()).containsExactly(new WeaknessRule("Fire", 2));
        assertThat(result.getResistances()).containsExactly(new WeaknessRule("Psychic", -20));
        assertThat(result.getAttacks()).hasSize(1);
        assertThat(result.getAttacks().get(0).getDamageType()).isEqualTo(DamageType.FIXED);
        assertThat(result.getMarker()).isNotNull();
    }

    @Test
    void maps_deck_view_without_game_model() {
        // Given
        Card card = Card.builder()
            .id("xy1-1")
            .name("Venusaur-EX")
            .supertype("Pokémon")
            .subtypes(List.of("Basic", "EX"))
            .build();

        // When
        DeckCardView result = mapper.toDeckView(card);

        // Then
        assertThat(result.basicPokemon()).isTrue();
    }
}
