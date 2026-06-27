package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;

class ActivePokemonEventFactoryTest {

    private InPlayPokemon pkmn(String cardId, String name, String instanceId) {
        return InPlayPokemon.builder()
            .instanceId(instanceId)
            .cardId(cardId)
            .name(name)
            .maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>())
            .build();
    }

    @Test
    void event_type_is_active_pokemon_entered() {
        GameEvent event = ActivePokemonEventFactory.entered(1L, 1L, pkmn("xy1-1", "Bulbasaur", "iid-1"), "SETUP");
        assertThat(event.getEventType()).isEqualTo(ActivePokemonEventFactory.EVENT_TYPE);
        assertThat(event.getEventType()).isEqualTo("ACTIVE_POKEMON_ENTERED");
    }

    @Test
    void event_payload_contains_expected_fields() {
        GameEvent event = ActivePokemonEventFactory.entered(99L, 2L, pkmn("xy1-5", "Charmeleon", "iid-5"), "RETREAT");

        assertThat(event.getGameId()).isEqualTo(99L);
        assertThat(event.getPayload().get("playerId")).isEqualTo(2L);
        assertThat(event.getPayload().get("cardId")).isEqualTo("xy1-5");
        assertThat(event.getPayload().get("pokemonName")).isEqualTo("Charmeleon");
        assertThat(event.getPayload().get("instanceId")).isEqualTo("iid-5");
        assertThat(event.getPayload().get("source")).isEqualTo("RETREAT");
    }

    @Test
    void null_cardId_replaced_with_empty_string() {
        GameEvent event = ActivePokemonEventFactory.entered(1L, 1L, pkmn(null, "Ghost", "iid-x"), "SETUP");
        assertThat(event.getPayload().get("cardId")).isEqualTo("");
    }

    @Test
    void null_name_replaced_with_empty_string() {
        GameEvent event = ActivePokemonEventFactory.entered(1L, 1L, pkmn("xy1-1", null, "iid-x"), "SETUP");
        assertThat(event.getPayload().get("pokemonName")).isEqualTo("");
    }

    @Test
    void null_instanceId_replaced_with_empty_string() {
        InPlayPokemon p = InPlayPokemon.builder()
            .instanceId(null)
            .cardId("xy1-1").name("Bulbasaur")
            .maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>())
            .build();
        GameEvent event = ActivePokemonEventFactory.entered(1L, 1L, p, "SETUP");
        assertThat(event.getPayload().get("instanceId")).isEqualTo("");
    }

    @Test
    void source_constants_are_correct() {
        assertThat(ActivePokemonEventFactory.SOURCE_SETUP).isEqualTo("SETUP");
        assertThat(ActivePokemonEventFactory.SOURCE_REPLACEMENT).isEqualTo("REPLACEMENT");
        assertThat(ActivePokemonEventFactory.SOURCE_RETREAT).isEqualTo("RETREAT");
        assertThat(ActivePokemonEventFactory.SOURCE_SWITCH).isEqualTo("SWITCH");
        assertThat(ActivePokemonEventFactory.SOURCE_EVOLUTION_ACTIVE).isEqualTo("EVOLUTION_ACTIVE");
    }

    @Test
    void all_source_types_build_valid_events() {
        InPlayPokemon p = pkmn("xy1-1", "Bulbasaur", "iid-1");
        for (String source : new String[]{
            ActivePokemonEventFactory.SOURCE_SETUP,
            ActivePokemonEventFactory.SOURCE_REPLACEMENT,
            ActivePokemonEventFactory.SOURCE_RETREAT,
            ActivePokemonEventFactory.SOURCE_SWITCH,
            ActivePokemonEventFactory.SOURCE_EVOLUTION_ACTIVE
        }) {
            GameEvent event = ActivePokemonEventFactory.entered(1L, 1L, p, source);
            assertThat(event.getPayload().get("source")).isEqualTo(source);
        }
    }
}
