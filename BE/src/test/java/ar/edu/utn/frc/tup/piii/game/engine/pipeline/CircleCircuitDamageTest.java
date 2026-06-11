package ar.edu.utn.frc.tup.piii.game.engine.pipeline;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.importer.AttackEffectParser;
import ar.edu.utn.frc.tup.piii.game.engine.cards.importer.ParsedAttackEffect;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.RaichuCircleCircuitHandler;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Demonstrates the Circle Circuit bug documented in
 * plan-latencia/06-bug-circle-circuit-bench-damage.md
 *
 * Circle Circuit's card text is "This attack does 20 damage times the number of
 * your Benched Pokémon" — the multiplier is YOUR bench, the target is the
 * OPPONENT'S ACTIVE Pokémon.
 *
 * The current implementation does the opposite: AttackEffectParser sees the words
 * "benched" + "damage" anywhere in the text and registers a BENCH_DAMAGE effect
 * that hits each of the opponent's Bench Pokémon with the base damage, instead
 * of multiplying and hitting the active.
 *
 * The defender's active Pokémon should receive `20 × attacker_bench_size` damage.
 * Instead, the defender's BENCH each receive 20 damage and the active is intact.
 */
class CircleCircuitDamageTest {

    private static final Long ATTACKER_ID = 1L;
    private static final Long DEFENDER_ID = 2L;
    private static final String RAICHU_CARD_ID = "xy1-43";
    private static final String CIRCLE_CIRCUIT = "Circle Circuit";
    private static final int BASE_DAMAGE = 20;

    private final ObjectMapper mapper = new ObjectMapper();

    /**
     * 1) PARSER STAGE — Circle Circuit's text ("20 damage TIMES the number of your
     * Benched Pokémon") must NOT be misinterpreted as a BENCH_DAMAGE attack. The
     * legitimate BENCH_DAMAGE pattern is "damage TO ... benched", not "damage TIMES
     * ... benched".
     */
    @Test
    void parser_does_not_tag_circle_circuit_as_bench_damage() {
        AttackEffectParser parser = new AttackEffectParser(mapper);

        ArrayNode attacks = mapper.createArrayNode();
        ObjectNode circleCircuit = mapper.createObjectNode();
        circleCircuit.put("name", CIRCLE_CIRCUIT);
        circleCircuit.put("text",
            "This attack does 20 damage times the number of your Benched Pokémon.");
        attacks.add(circleCircuit);

        List<ParsedAttackEffect> effects = parser.parse(RAICHU_CARD_ID, attacks);

        assertThat(effects)
            .as("parser must not produce a BENCH_DAMAGE effect for multiplier attacks")
            .extracting(ParsedAttackEffect::effectType)
            .doesNotContain("BENCH_DAMAGE");
    }

    /**
     * Sanity check: the parser must still recognize REAL bench-damage attacks like
     * "Does 30 damage to 2 of your opponent's Benched Pokémon".
     */
    @Test
    void parser_still_tags_legitimate_bench_damage_attacks() {
        AttackEffectParser parser = new AttackEffectParser(mapper);

        ArrayNode attacks = mapper.createArrayNode();
        ObjectNode realBenchAttack = mapper.createObjectNode();
        realBenchAttack.put("name", "Sample Bench Attack");
        realBenchAttack.put("text",
            "This attack does 30 damage to 2 of your opponent's Benched Pokémon.");
        attacks.add(realBenchAttack);

        List<ParsedAttackEffect> effects = parser.parse("dummy", attacks);

        assertThat(effects)
            .extracting(ParsedAttackEffect::effectType)
            .contains("BENCH_DAMAGE");
        ParsedAttackEffect benchDamage = effects.stream()
            .filter(e -> "BENCH_DAMAGE".equals(e.effectType()))
            .findFirst()
            .orElseThrow();
        assertThat(benchDamage.params().path("amount").asInt()).isEqualTo(30);
        assertThat(benchDamage.params().path("target").asText()).isEqualTo("OPPONENT_BENCH");
    }

    /**
     * 2) PIPELINE STAGE — with the {@link RaichuCircleCircuitHandler} registered,
     * Circle Circuit must deal {@code 20 × attacker bench size} damage to the
     * opponent's ACTIVE Pokémon and leave the bench untouched.
     */
    @Test
    void pipeline_damages_opponent_active_with_bench_multiplier() {
        // Fixture: Raichu (attacker) with 3 bench Pokémon, defender with 1 active + 2 bench.
        Fixture fx = buildFixture(/* attackerBench */ 3, /* defenderBench */ 2);

        // Register the new handler so it can set bonusDamage = bench size.
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(new RaichuCircleCircuitHandler()));

        // No BENCH_DAMAGE effect any more (post-parser-fix).
        AttackPipeline pipeline = new AttackPipeline(
            new DamageCalculator(registry),
            registry,
            new VictoryConditionChecker(),
            new InMemoryRepo(List.of()),
            new DeterministicRandomizer(),
            new EnergyRequirementValidator()
        );

        AttackRequest request = AttackRequest.builder()
            .context(fx.context)
            .attackerPlayerId(ATTACKER_ID)
            .attacker(fx.raichu)
            .defender(fx.defenderActive)
            .attack(fx.circleCircuit)
            .attackerCardId(RAICHU_CARD_ID)
            .build();

        pipeline.process(request);

        int expectedActiveHp = fx.defenderActive.getMaxHp() - (BASE_DAMAGE * 3);
        assertThat(fx.defenderActive.getCurrentHp())
            .as("active takes 20 × attacker_bench (3) = 60 damage")
            .isEqualTo(expectedActiveHp);

        for (InPlayPokemon benchPkm : fx.defenderBench) {
            assertThat(benchPkm.getCurrentHp())
                .as("bench '%s' must NOT be damaged", benchPkm.getName())
                .isEqualTo(benchPkm.getMaxHp());
        }
    }

    /**
     * 3) HANDLER UNIT — the new {@link RaichuCircleCircuitHandler} must set
     * {@code bonusDamage} to the attacker's bench size whenever Circle Circuit
     * is declared, and leave other attacks (e.g. Thunderbolt) untouched.
     */
    @Test
    void raichu_handler_sets_bonus_damage_to_attacker_bench_size() {
        Fixture fx = buildFixture(4, 0);
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();

        AttackRequest req = AttackRequest.builder()
            .context(fx.context)
            .attackerPlayerId(ATTACKER_ID)
            .attacker(fx.raichu)
            .defender(fx.defenderActive)
            .attack(fx.circleCircuit)
            .attackerCardId(RAICHU_CARD_ID)
            .build();

        handler.onBeforeWeaknessCalculation(req, fx.context);

        assertThat(req.getBonusDamage()).isEqualTo(4);
    }

    @Test
    void raichu_handler_ignores_other_attacks() {
        Fixture fx = buildFixture(3, 0);
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();

        AttackDefinition thunderbolt = AttackDefinition.builder()
            .name("Thunderbolt")
            .cost(new ArrayList<>())
            .baseDamage(100)
            .damageType(DamageType.FIXED)
            .build();

        AttackRequest req = AttackRequest.builder()
            .context(fx.context)
            .attackerPlayerId(ATTACKER_ID)
            .attacker(fx.raichu)
            .defender(fx.defenderActive)
            .attack(thunderbolt)
            .attackerCardId(RAICHU_CARD_ID)
            .build();

        handler.onBeforeWeaknessCalculation(req, fx.context);

        assertThat(req.getBonusDamage())
            .as("non-Circle-Circuit attacks must not be affected")
            .isEqualTo(0);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Test fixtures
    // ─────────────────────────────────────────────────────────────────────────

    private Fixture buildFixture(int attackerBenchSize, int defenderBenchSize) {
        InPlayPokemon raichu = pokemon("raichu", RAICHU_CARD_ID, "Lightning", 90);
        AttackDefinition circleCircuit = AttackDefinition.builder()
            .name(CIRCLE_CIRCUIT)
            .cost(new ArrayList<>())
            .baseDamage(BASE_DAMAGE)
            .damageType(DamageType.TIMES)
            .build();
        raichu.getAttacks().add(circleCircuit);

        InPlayPokemon defenderActive = pokemon("venusaur-ex", "xy1-1", "Grass", 180);

        List<InPlayPokemon> attackerBench = new ArrayList<>();
        for (int i = 0; i < attackerBenchSize; i++) {
            attackerBench.add(pokemon("att-bench-" + i, "ab" + i, "Lightning", 60));
        }
        List<InPlayPokemon> defenderBench = new ArrayList<>();
        for (int i = 0; i < defenderBenchSize; i++) {
            defenderBench.add(pokemon("def-bench-" + i, "db" + i, "Grass", 70));
        }

        PlayerBoard attackerBoard = PlayerBoard.builder()
            .userId(ATTACKER_ID)
            .active(raichu)
            .bench(attackerBench)
            .hand(new ArrayList<>())
            .deck(new ArrayList<>(List.of("a-draw")))
            .prizes(new ArrayList<>(List.of("a-p1", "a-p2")))
            .prizesCount(2)
            .build();
        PlayerBoard defenderBoard = PlayerBoard.builder()
            .userId(DEFENDER_ID)
            .active(defenderActive)
            .bench(defenderBench)
            .hand(new ArrayList<>())
            .deck(new ArrayList<>(List.of("d-draw")))
            .prizes(new ArrayList<>(List.of("d-p1", "d-p2")))
            .prizesCount(2)
            .build();

        GameContext context = GameContext.builder()
            .gameId(999L)
            .player1Id(ATTACKER_ID)
            .player2Id(DEFENDER_ID)
            .currentTurnPlayerId(ATTACKER_ID)
            .randomizer(new DeterministicRandomizer())
            .board(GameBoard.builder()
                .player1Board(attackerBoard)
                .player2Board(defenderBoard)
                .build())
            .build();

        // Make the attack cost trivially payable.
        circleCircuit.getCost().clear();

        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());

        return new Fixture(context, registry, raichu, circleCircuit, defenderActive, defenderBench);
    }

    private static InPlayPokemon pokemon(String name, String cardId, String type, int hp) {
        return InPlayPokemon.builder()
            .instanceId(name + "-instance")
            .cardId(cardId)
            .name(name)
            .maxHp(hp)
            .currentHp(hp)
            .types(new ArrayList<>(List.of(type)))
            .build();
    }

    private record Fixture(
        GameContext context,
        CardHandlerRegistry registry,
        InPlayPokemon raichu,
        AttackDefinition circleCircuit,
        InPlayPokemon defenderActive,
        List<InPlayPokemon> defenderBench
    ) {}

    private record InMemoryRepo(List<AttackEffect> effects) implements AttackEffectRepositoryPort {
        @Override
        public Optional<AttackEffect> findByCardIdAndAttackNameAndEffectType(
            String cardId, String attackName, String effectType) {
            return effects.stream()
                .filter(e -> cardId.equals(e.getCardId()))
                .filter(e -> attackName.equals(e.getAttackName()))
                .filter(e -> effectType.equals(e.getEffectType()))
                .findFirst();
        }

        @Override
        public List<AttackEffect> findByCardId(String cardId) {
            return effects.stream().filter(e -> cardId.equals(e.getCardId())).toList();
        }
    }
}
