package ar.edu.utn.frc.tup.piii.game.engine.cards.importer;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AttackEffectParserTest {

    private ObjectMapper objectMapper;
    private AttackEffectParser parser;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        parser = new AttackEffectParser(objectMapper);
    }

    @Test
    void detects_bench_damage() throws Exception {
        // Given
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Hydro Bombard","text":"Does 30 damage to 2 of your opponent's Benched Pokemon."}]
            """);

        // When
        List<ParsedAttackEffect> effects = parser.parse("xy1-2", attacks);

        // Then
        ParsedAttackEffect effect = find(effects, "BENCH_DAMAGE");
        assertThat(effect.params().get("amount").asInt()).isEqualTo(30);
        assertThat(effect.params().get("applyWeaknessResistance").asBoolean()).isFalse();
    }

    @Test
    void detects_status_effects() throws Exception {
        // Given
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Crisis Vine","text":"Your opponent's Active Pokemon is now Paralyzed and Poisoned."}]
            """);

        // When
        List<ParsedAttackEffect> effects = parser.parse("xy1-2", attacks);

        // Then
        assertThat(effects).extracting(ParsedAttackEffect::effectType)
            .contains("APPLY_PARALYZED", "APPLY_POISONED");
    }

    @Test
    void detects_ignore_weakness_resistance() throws Exception {
        // Given
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Mist Slash","text":"This attack's damage isn't affected by Weakness, Resistance, or any other effects on your opponent's Active Pokemon."}]
            """);

        // When
        List<ParsedAttackEffect> effects = parser.parse("xy1-41", attacks);

        // Then
        assertThat(effects).extracting(ParsedAttackEffect::effectType)
            .contains("IGNORE_WEAKNESS", "IGNORE_RESISTANCE", "IGNORE_DEFENDER_EFFECTS");
    }

    private ParsedAttackEffect find(List<ParsedAttackEffect> effects, String effectType) {
        return effects.stream()
            .filter(effect -> effectType.equals(effect.effectType()))
            .findFirst()
            .orElseThrow();
    }
}
