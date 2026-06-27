package ar.edu.utn.frc.tup.piii.game.engine.cards.importer;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class AttackEffectParserTest {

    private ObjectMapper objectMapper;
    private AttackEffectParser parser;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        parser = new AttackEffectParser(objectMapper);
    }

    // --- v1 patterns ---

    @Test
    void detects_bench_damage() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Hydro Bombard","text":"Does 30 damage to 2 of your opponent's Benched Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-2", attacks);
        ParsedAttackEffect effect = find(effects, "BENCH_DAMAGE");
        assertThat(effect.params().get("amount").asInt()).isEqualTo(30);
        assertThat(effect.params().get("applyWeaknessResistance").asBoolean()).isFalse();
    }

    @Test
    void detects_bench_damage_count_and_random() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [
              {"name":"Hydro Bombard","text":"Does 30 damage to 2 of your opponent's Benched Pokemon."},
              {"name":"Spread","text":"Does 20 damage to each of your opponent's Benched Pokemon."},
              {"name":"Random Shock","text":"Does 30 damage to 1 of your opponent's Benched Pokemon at random."}
            ]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-x", attacks);

        ParsedAttackEffect bombard = effects.stream()
            .filter(e -> "BENCH_DAMAGE".equals(e.effectType()) && "Hydro Bombard".equals(e.attackName()))
            .findFirst().orElseThrow();
        assertThat(bombard.params().get("amount").asInt()).isEqualTo(30);
        assertThat(bombard.params().get("count").asInt()).isEqualTo(2);
        assertThat(bombard.params().has("random")).isFalse();

        ParsedAttackEffect spread = effects.stream()
            .filter(e -> "BENCH_DAMAGE".equals(e.effectType()) && "Spread".equals(e.attackName()))
            .findFirst().orElseThrow();
        assertThat(spread.params().has("count")).isFalse();

        ParsedAttackEffect rnd = effects.stream()
            .filter(e -> "BENCH_DAMAGE".equals(e.effectType()) && "Random Shock".equals(e.attackName()))
            .findFirst().orElseThrow();
        assertThat(rnd.params().get("count").asInt()).isEqualTo(1);
        assertThat(rnd.params().get("random").asBoolean()).isTrue();
    }

    @Test
    void detects_status_effects() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Crisis Vine","text":"Your opponent's Active Pokemon is now Paralyzed and Poisoned."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-2", attacks);
        assertThat(effects).extracting(ParsedAttackEffect::effectType)
            .contains("APPLY_PARALYZED", "APPLY_POISONED");
    }

    @Test
    void detects_ignore_weakness_resistance() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Mist Slash","text":"This attack's damage isn't affected by Weakness, Resistance, or any other effects on your opponent's Active Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-41", attacks);
        assertThat(effects).extracting(ParsedAttackEffect::effectType)
            .contains("IGNORE_WEAKNESS", "IGNORE_RESISTANCE", "IGNORE_DEFENDER_EFFECTS");
    }

    // --- v2 patterns ---

    @Test
    void detects_flip_heads_bonus_damage() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Aerial Ace","text":"Flip a coin. If heads, this attack does 30 more damage."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-102", attacks);
        ParsedAttackEffect e = find(effects, "FLIP_HEADS_BONUS_DAMAGE");
        assertThat(e.params().get("bonus").asInt()).isEqualTo(30);
    }

    @Test
    void detects_flip_tails_fail() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Hyper Fang","text":"Flip a coin. If tails, this attack does nothing."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-106", attacks);
        assertThat(effects).extracting(ParsedAttackEffect::effectType).contains("FLIP_TAILS_FAIL");
    }

    @Test
    void detects_flip_coins_times_damage() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Pin Missile","text":"Flip 4 coins. This attack does 10 damage times the number of heads."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-12", attacks);
        ParsedAttackEffect e = find(effects, "FLIP_COINS_TIMES_DAMAGE");
        assertThat(e.params().get("coins").asInt()).isEqualTo(4);
        assertThat(e.params().get("perHeads").asInt()).isEqualTo(10);
        assertThat(e.params().get("untilTails").asBoolean()).isFalse();
    }

    @Test
    void detects_flip_until_tails() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Continuous Tumble","text":"Flip a coin until you get tails. This attack does 30 damage times the number of heads."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-52", attacks);
        ParsedAttackEffect e = find(effects, "FLIP_COINS_TIMES_DAMAGE");
        assertThat(e.params().get("untilTails").asBoolean()).isTrue();
        assertThat(e.params().get("perHeads").asInt()).isEqualTo(30);
    }

    @Test
    void detects_recoil_damage() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Take Down","text":"This Pokemon does 10 damage to itself."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-100", attacks);
        ParsedAttackEffect e = find(effects, "RECOIL_DAMAGE");
        assertThat(e.params().get("amount").asInt()).isEqualTo(10);
    }

    @Test
    void detects_flip_tails_self_damage_not_plain_recoil() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Splash Bomb","text":"Flip a coin. If tails, this Pokemon does 30 damage to itself."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-142", attacks);
        assertThat(effects).extracting(ParsedAttackEffect::effectType)
            .contains("FLIP_TAILS_SELF_DAMAGE")
            .doesNotContain("RECOIL_DAMAGE");
    }

    @Test
    void detects_heal_self_with_status_removal() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Refresh","text":"Heal 30 damage and remove all Special Conditions from this Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-36", attacks);
        ParsedAttackEffect e = find(effects, "HEAL_SELF");
        assertThat(e.params().get("amount").asInt()).isEqualTo(30);
        assertThat(e.params().get("removeStatus").asBoolean()).isTrue();
    }

    @Test
    void detects_heal_own_pokemon_all_scope() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Heal Bell","text":"Heal 10 damage from each of your Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-104", attacks);
        ParsedAttackEffect e = find(effects, "HEAL_OWN_POKEMON");
        assertThat(e.params().get("scope").asText()).isEqualTo("ALL");
        assertThat(e.params().get("amount").asInt()).isEqualTo(10);
    }

    @Test
    void detects_discard_energy_self_typed_all() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Flare Blitz","text":"Discard all Fire Energy attached to this Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-28", attacks);
        ParsedAttackEffect e = find(effects, "DISCARD_ENERGY_SELF");
        assertThat(e.params().get("count").asText()).isEqualTo("all");
        assertThat(e.params().get("energyType").asText()).isEqualTo("Fire");
    }

    @Test
    void detects_discard_energy_defender_with_flip() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Energy Cutoff","text":"Flip a coin. If heads, discard an Energy attached to your opponent's Active Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-114", attacks);
        ParsedAttackEffect e = find(effects, "DISCARD_ENERGY_DEFENDER");
        assertThat(e.params().get("requireFlip").asBoolean()).isTrue();
        assertThat(e.params().get("count").asInt()).isEqualTo(1);
    }

    @Test
    void detects_damage_per_own_energy() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Blaze Ball","text":"This attack does 20 more damage for each Fire Energy attached to this Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-26", attacks);
        ParsedAttackEffect e = find(effects, "DAMAGE_PER_OWN_ENERGY");
        assertThat(e.params().get("perEnergy").asInt()).isEqualTo(20);
        assertThat(e.params().get("energyType").asText()).isEqualTo("Fire");
    }

    @Test
    void detects_damage_per_own_bench_not_energy() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Circle Circuit","text":"This attack does 20 damage times the number of your Benched Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-43", attacks);
        assertThat(effects).extracting(ParsedAttackEffect::effectType)
            .contains("DAMAGE_PER_OWN_BENCH")
            .doesNotContain("DAMAGE_PER_OWN_ENERGY", "BENCH_DAMAGE");
        ParsedAttackEffect e = find(effects, "DAMAGE_PER_OWN_BENCH");
        assertThat(e.params().get("perBenched").asInt()).isEqualTo(20);
    }

    @Test
    void detects_bonus_vs_ex() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Bite Off","text":"If your opponent's Active Pokemon is a Pokemon-EX, this attack does 60 more damage."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-110", attacks);
        ParsedAttackEffect e = find(effects, "BONUS_IF_DEFENDER_IS_EX");
        assertThat(e.params().get("bonus").asInt()).isEqualTo(60);
    }

    @Test
    void detects_draw_cards() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Double Draw","text":"Draw 2 cards."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-63", attacks);
        ParsedAttackEffect e = find(effects, "DRAW_CARDS");
        assertThat(e.params().get("count").asInt()).isEqualTo(2);
    }

    @Test
    void detects_attach_discard_energy_on_flip_for_lapras_seafaring() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Seafaring","text":"Flip 3 coins. For each heads, attach a Water Energy card from your discard pile to your Benched Pokemon in any way you like."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-35", attacks);
        ParsedAttackEffect e = find(effects, "ATTACH_DISCARD_ENERGY_ON_FLIP");
        assertThat(e.params().get("coins").asInt()).isEqualTo(3);
        assertThat(e.params().get("energyType").asText()).isEqualTo("Water");
    }

    @Test
    void detects_fixed_attach_discard_energy_for_yveltal_oblivion_wing() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Oblivion Wing","text":"Attach a Darkness Energy card from your discard pile to 1 of your Benched Pokemon."}]
            """);

        List<ParsedAttackEffect> effects = parser.parse("xy1-78", attacks);

        assertThat(effects).hasSize(1);
        ParsedAttackEffect effect = find(effects, "ATTACH_DISCARD_ENERGY");
        assertThat(effect.params().get("count").asInt()).isEqualTo(1);
        assertThat(effect.params().get("energyType").asText()).isEqualTo("Darkness");
    }

    @Test
    void detects_switch_self_with_forced_opponent() throws Exception {
        JsonNode attacks = objectMapper.readTree("""
            [{"name":"Rapid Spin","text":"Switch this Pokemon with 1 of your Benched Pokemon. Then, your opponent switches his or her Active Pokemon with 1 of his or her Benched Pokemon."}]
            """);
        List<ParsedAttackEffect> effects = parser.parse("xy1-29", attacks);
        ParsedAttackEffect e = find(effects, "SWITCH_SELF_WITH_BENCH");
        assertThat(e.params().get("forceOpponentSwitch").asBoolean()).isTrue();
    }

    // --- Coverage check against real XY1 catalog ---

    /**
     * Walks every XY1 Pokemon card with non-trivial attack text and asserts the parser
     * generates at least one effect. Target: ≥85 cards covered (out of ~107 with text).
     * Pokemon left uncovered are expected to be the ~10 "genuinely unique" ones from the
     * briefing's keep-list (Aegislash, Slurpuff, Trevenant, Chesnaught, Furfrou, Arbok,
     * Greninja×2, Rhyperior, Voltorb).
     */
    @Test
    void covers_majority_of_xy1_catalog() throws Exception {
        try (InputStream in = AttackEffectParserTest.class.getClassLoader()
            .getResourceAsStream("seed/cards.json")) {
            assertThat(in).as("seed/cards.json must be on the test classpath").isNotNull();
            JsonNode cards = objectMapper.readTree(in);

            Set<String> coveredCards = new HashSet<>();
            Set<String> uncoveredCards = new HashSet<>();
            Set<String> distinctEffectTypes = new HashSet<>();

            for (JsonNode card : cards) {
                String id = card.path("id").asText();
                if (!id.startsWith("xy1-")) continue;
                if (!"Pokémon".equals(card.path("supertype").asText())) continue;
                JsonNode attacks = card.path("attacks");
                if (!attacks.isArray() || attacks.size() == 0) continue;
                boolean hasText = false;
                for (JsonNode a : attacks) {
                    if (!a.path("text").asText("").isBlank()) { hasText = true; break; }
                }
                if (!hasText) continue;

                List<ParsedAttackEffect> parsed = parser.parse(id, attacks);
                if (parsed.isEmpty()) {
                    uncoveredCards.add(id);
                } else {
                    coveredCards.add(id);
                    parsed.forEach(p -> distinctEffectTypes.add(p.effectType()));
                }
            }

            System.out.println("[coverage] covered=" + coveredCards.size()
                + " uncovered=" + uncoveredCards.size()
                + " distinctEffectTypes=" + distinctEffectTypes.size());
            System.out.println("[coverage] uncovered cards: " + uncoveredCards);
            System.out.println("[coverage] distinct effect types: " + distinctEffectTypes);

            assertThat(coveredCards.size())
                .as("must cover at least 85 XY1 Pokemon with attack text")
                .isGreaterThanOrEqualTo(85);
            assertThat(distinctEffectTypes.size())
                .as("must emit at least 18 distinct effect types from real catalog")
                .isGreaterThanOrEqualTo(18);
        }
    }

    private ParsedAttackEffect find(List<ParsedAttackEffect> effects, String effectType) {
        return effects.stream()
            .filter(effect -> effectType.equals(effect.effectType()))
            .findFirst()
            .orElseThrow(() -> new AssertionError(
                "Expected effect " + effectType + " in: " +
                    effects.stream().map(ParsedAttackEffect::effectType).toList()));
    }
}
