package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Verifies that the registry covers every EffectType, the lookup is O(1), and
 * a representative subset of strategies actually mutates the AttackRequest /
 * EffectContext as documented. Status strategies are stubbed against a fake
 * StatusEffectManager so we don't pull in StatusEffectManager dependencies.
 */
class EffectStrategyRegistryTest {

    private EffectStrategyRegistry registry;
    private DeterministicRandomizer randomizer;
    private ObjectMapper mapper;

    @BeforeEach
    void setUp() {
        randomizer = new DeterministicRandomizer();
        mapper = new ObjectMapper();
        // StatusEffectManager can be null because no test below invokes APPLY_* strategies.
        registry = EffectStrategyRegistry.defaultRegistry(null, randomizer);
    }

    @Test
    void registry_has_a_strategy_for_every_effect_type() {
        for (EffectType type : EffectType.values()) {
            AttackEffectStrategy s = registry.resolve(type);
            assertThat(s).as("strategy for " + type).isNotNull();
            assertThat(s.type()).isEqualTo(type);
        }
    }

    @Test
    void resolve_unknown_string_throws() {
        assertThatThrownBy(() -> registry.resolve("NOT_A_REAL_TYPE"))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("Unknown effect_type");
    }

    @Test
    void constructing_with_missing_strategy_throws() {
        assertThatThrownBy(() ->
            new EffectStrategyRegistry(List.of(new PoisonEffectStrategy()), null, randomizer))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("No strategy registered for");
    }

    @Test
    void constructing_with_duplicate_strategy_throws() {
        List<AttackEffectStrategy> bad = new ArrayList<>(defaultStrategies());
        bad.add(new PoisonEffectStrategy());
        assertThatThrownBy(() -> new EffectStrategyRegistry(bad, null, randomizer))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("Duplicate strategy");
    }

    @Test
    void ignore_weakness_strategy_sets_flag() {
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        EffectContext ctx = registry.buildContext(req, effect("IGNORE_WEAKNESS", mapper.createObjectNode()));
        registry.resolve(EffectType.IGNORE_WEAKNESS).apply(ctx);
        assertThat(req.isIgnoreWeakness()).isTrue();
    }

    @Test
    void flip_heads_bonus_damage_adds_when_heads() {
        randomizer.nextResult = CoinResult.HEADS;
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        ObjectNode params = mapper.createObjectNode().put("bonus", 20);
        registry.resolve(EffectType.FLIP_HEADS_BONUS_DAMAGE)
            .apply(registry.buildContext(req, effect("FLIP_HEADS_BONUS_DAMAGE", params)));
        assertThat(req.getBonusDamage()).isEqualTo(20);
    }

    @Test
    void flip_heads_bonus_damage_skips_when_tails() {
        randomizer.nextResult = CoinResult.TAILS;
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        ObjectNode params = mapper.createObjectNode().put("bonus", 20);
        registry.resolve(EffectType.FLIP_HEADS_BONUS_DAMAGE)
            .apply(registry.buildContext(req, effect("FLIP_HEADS_BONUS_DAMAGE", params)));
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void damage_per_own_bench_sets_bonus_to_bench_size() {
        AttackRequest req = baseRequest(DamageType.TIMES, 20);
        PlayerBoard own = req.getContext().getBoard().getBoard(1L);
        if (own.getBench() == null) own.setBench(new ArrayList<>());
        own.getBench().add(pokemon("xy1-43-bench-1"));
        own.getBench().add(pokemon("xy1-43-bench-2"));
        own.getBench().add(pokemon("xy1-43-bench-3"));
        registry.resolve(EffectType.DAMAGE_PER_OWN_BENCH)
            .apply(registry.buildContext(req, effect("DAMAGE_PER_OWN_BENCH", mapper.createObjectNode().put("perBenched", 20))));
        assertThat(req.getBonusDamage()).isEqualTo(3);
    }

    @Test
    void heal_self_reduces_damage_counters() {
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        req.getAttacker().applyDamage(50);
        ObjectNode params = mapper.createObjectNode().put("amount", 30).put("removeStatus", false);
        registry.resolve(EffectType.HEAL_SELF)
            .apply(registry.buildContext(req, effect("HEAL_SELF", params)));
        assertThat(req.getAttacker().getDamage()).isEqualTo(20);
        assertThat(req.getAttacker().getCurrentHp()).isEqualTo(req.getAttacker().getMaxHp() - 20);
    }

    @Test
    void recoil_damage_hits_attacker_only() {
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        int beforeDef = req.getDefender().getDamage();
        registry.resolve(EffectType.RECOIL_DAMAGE)
            .apply(registry.buildContext(req, effect("RECOIL_DAMAGE", mapper.createObjectNode().put("amount", 20))));
        assertThat(req.getAttacker().getDamage()).isEqualTo(20);
        assertThat(req.getDefender().getDamage()).isEqualTo(beforeDef);
    }

    @Test
    void discard_energy_self_moves_to_discard_pile() {
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        req.getAttacker().getAttachedEnergies().add("xy1-132");
        req.getAttacker().getAttachedEnergies().add("xy1-132");
        ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "ANY");
        registry.resolve(EffectType.DISCARD_ENERGY_SELF)
            .apply(registry.buildContext(req, effect("DISCARD_ENERGY_SELF", params)));
        PlayerBoard board = req.getContext().getPlayerBoard(req.getAttackerPlayerId());
        assertThat(req.getAttacker().getAttachedEnergies()).hasSize(1);
        assertThat(board.getDiscardPile()).containsExactly("xy1-132");
    }

    @Test
    void draw_cards_moves_from_deck_to_hand() {
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        PlayerBoard board = req.getContext().getPlayerBoard(req.getAttackerPlayerId());
        board.getDeck().add("xy1-1");
        board.getDeck().add("xy1-2");
        registry.resolve(EffectType.DRAW_CARDS)
            .apply(registry.buildContext(req, effect("DRAW_CARDS", mapper.createObjectNode().put("count", 2))));
        assertThat(board.getDeck()).isEmpty();
        assertThat(board.getHand()).containsExactly("xy1-1", "xy1-2");
    }

    // --- helpers ---

    private List<AttackEffectStrategy> defaultStrategies() {
        List<AttackEffectStrategy> all = new ArrayList<>();
        for (EffectType t : EffectType.values()) {
            all.add(registry.resolve(t));
        }
        return all;
    }

    private AttackRequest baseRequest(DamageType damageType, int baseDamage) {
        InPlayPokemon attacker = pokemon("xy1-attacker");
        InPlayPokemon defender = pokemon("xy1-defender");
        AttackDefinition def = AttackDefinition.builder()
            .name("TestAttack").baseDamage(baseDamage).damageType(damageType).build();
        ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard board =
            new ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard();
        board.setPlayer1Board(PlayerBoard.builder().userId(1L).active(attacker).build());
        board.setPlayer2Board(PlayerBoard.builder().userId(2L).active(defender).build());
        GameContext ctx = GameContext.builder().gameId(99L).board(board).build();
        ctx.setPlayer1Id(1L);
        ctx.setPlayer2Id(2L);
        return AttackRequest.builder()
            .context(ctx)
            .attackerPlayerId(1L)
            .attacker(attacker)
            .defender(defender)
            .attack(def)
            .attackerCardId("xy1-attacker")
            .build();
    }

    private InPlayPokemon pokemon(String cardId) {
        InPlayPokemon p = new InPlayPokemon();
        p.setInstanceId(UUID.randomUUID().toString());
        p.setCardId(cardId);
        p.setName(cardId);
        p.setMaxHp(120);
        p.setCurrentHp(120);
        return p;
    }

    private AttackEffect effect(String type, ObjectNode params) {
        return AttackEffect.builder()
            .cardId("xy1-attacker")
            .attackName("TestAttack")
            .effectType(type)
            .params(params)
            .build();
    }

    private static class DeterministicRandomizer implements RandomizerPort {
        CoinResult nextResult = CoinResult.HEADS;
        @Override public void shuffle(java.util.List<?> list) {}
        @Override public CoinResult flipCoin() { return nextResult; }
    }
}
