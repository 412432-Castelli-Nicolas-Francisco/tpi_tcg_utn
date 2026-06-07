package ar.edu.utn.frc.tup.piii.game.engine.model.energy;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class EnergyProfileMapperTest {

    private final ObjectMapper mapper = new ObjectMapper();

    private Card cardWithProfile(String id, String profileJson) throws Exception {
        return Card.builder()
            .id(id)
            .name("Test")
            .supertype("Energy")
            .energyProfile(mapper.readTree(profileJson))
            .build();
    }

    @Test
    void buildLookup_skips_cards_without_energy_profile() throws Exception {
        Card pokemon = Card.builder().id("xy1-1").name("Bulbasaur").supertype("Pokémon").build();
        Card trainer = Card.builder().id("xy1-70").name("Potion").supertype("Trainer").build();

        Map<String, EnergyProfile> lookup = EnergyProfileMapper.buildLookup(Map.of(
            "xy1-1", pokemon, "xy1-70", trainer));

        assertThat(lookup).isEmpty();
    }

    @Test
    void buildLookup_parses_basic_energy() throws Exception {
        Card fire = cardWithProfile("xy1-133",
            "{\"kind\":\"BASIC\",\"provides\":[\"Fire\"],\"units\":1,\"attachToAny\":false,\"providesAny\":false,\"onAttachDamage\":0}");

        Map<String, EnergyProfile> lookup = EnergyProfileMapper.buildLookup(Map.of("xy1-133", fire));

        assertThat(lookup).containsKey("xy1-133");
        EnergyProfile p = lookup.get("xy1-133");
        assertThat(p.kind()).isEqualTo(EnergyKind.BASIC);
        assertThat(p.provides()).containsExactly("Fire");
        assertThat(p.units()).isEqualTo(1);
        assertThat(p.attachToAny()).isFalse();
        assertThat(p.providesAny()).isFalse();
        assertThat(p.onAttachDamage()).isEqualTo(0);
    }

    @Test
    void buildLookup_parses_double_colorless_energy() throws Exception {
        Card dce = cardWithProfile("xy1-130",
            "{\"kind\":\"SPECIAL\",\"provides\":[\"Colorless\"],\"units\":2,\"attachToAny\":true,\"providesAny\":false,\"onAttachDamage\":0}");

        Map<String, EnergyProfile> lookup = EnergyProfileMapper.buildLookup(Map.of("xy1-130", dce));

        EnergyProfile p = lookup.get("xy1-130");
        assertThat(p.kind()).isEqualTo(EnergyKind.SPECIAL);
        assertThat(p.provides()).containsExactly("Colorless");
        assertThat(p.units()).isEqualTo(2);
        assertThat(p.attachToAny()).isTrue();
        assertThat(p.providesAny()).isFalse();
    }

    @Test
    void buildLookup_parses_rainbow_energy() throws Exception {
        Card rainbow = cardWithProfile("xy1-131",
            "{\"kind\":\"SPECIAL\",\"provides\":[],\"units\":1,\"attachToAny\":true,\"providesAny\":true,\"onAttachDamage\":10}");

        Map<String, EnergyProfile> lookup = EnergyProfileMapper.buildLookup(Map.of("xy1-131", rainbow));

        EnergyProfile p = lookup.get("xy1-131");
        assertThat(p.kind()).isEqualTo(EnergyKind.SPECIAL);
        assertThat(p.provides()).isEmpty();
        assertThat(p.units()).isEqualTo(1);
        assertThat(p.attachToAny()).isTrue();
        assertThat(p.providesAny()).isTrue();
        assertThat(p.onAttachDamage()).isEqualTo(10);
    }

    @Test
    void forCard_returns_null_for_card_without_profile() {
        Card pokemon = Card.builder().id("xy1-1").name("Bulbasaur").supertype("Pokémon").build();
        assertThat(EnergyProfileMapper.forCard(pokemon)).isNull();
    }

    @Test
    void buildLookup_handles_null_map() {
        assertThat(EnergyProfileMapper.buildLookup(null)).isEmpty();
    }
}
