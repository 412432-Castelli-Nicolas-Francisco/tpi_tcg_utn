package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.util.LinkedList;
import java.util.List;
import java.util.Queue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/**
 * Unit tests for each individual AttackEffectStrategy implementation.
 * Complements EffectStrategyRegistryTest which covers the registry itself
 * and a representative subset of strategies.
 */
class AttackEffectStrategiesTest {

    private static final long ATTACKER_ID = 1L;
    private static final long DEFENDER_ID = 2L;

    private DeterministicRandomizer headsRandomizer;
    private DeterministicRandomizer tailsRandomizer;
    private ObjectMapper mapper;

    @BeforeEach
    void setUp() {
        headsRandomizer = new DeterministicRandomizer(CoinResult.HEADS);
        tailsRandomizer = new DeterministicRandomizer(CoinResult.TAILS);
        mapper = new ObjectMapper();
    }

    // -------------------------------------------------------------------------
    // Status strategies (AbstractStatusEffectStrategy subclasses)
    // -------------------------------------------------------------------------

    @Nested
    class StatusStrategiesTest {

        @Test
        void poison_strategy_has_correct_type() {
            assertThat(new PoisonEffectStrategy().type()).isEqualTo(EffectType.APPLY_POISONED);
        }

        @Test
        void burn_strategy_has_correct_type() {
            assertThat(new BurnEffectStrategy().type()).isEqualTo(EffectType.APPLY_BURNED);
        }

        @Test
        void sleep_strategy_has_correct_type() {
            assertThat(new SleepEffectStrategy().type()).isEqualTo(EffectType.APPLY_ASLEEP);
        }

        @Test
        void paralyze_strategy_has_correct_type() {
            assertThat(new ParalyzeEffectStrategy().type()).isEqualTo(EffectType.APPLY_PARALYZED);
        }

        @Test
        void confuse_strategy_has_correct_type() {
            assertThat(new ConfuseEffectStrategy().type()).isEqualTo(EffectType.APPLY_CONFUSED);
        }

        @Test
        void poison_calls_status_manager_with_poisoned_condition() {
            StatusEffectManager mgr = mock(StatusEffectManager.class);
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            new PoisonEffectStrategy().apply(ctx(req, mapper.createObjectNode(), mgr, headsRandomizer));
            verify(mgr).applyStatus(req.getDefender(), StatusCondition.POISONED, req.getContext());
        }

        @Test
        void burn_calls_status_manager_with_burned_condition() {
            StatusEffectManager mgr = mock(StatusEffectManager.class);
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            new BurnEffectStrategy().apply(ctx(req, mapper.createObjectNode(), mgr, headsRandomizer));
            verify(mgr).applyStatus(req.getDefender(), StatusCondition.BURNED, req.getContext());
        }

        @Test
        void sleep_calls_status_manager_with_asleep_condition() {
            StatusEffectManager mgr = mock(StatusEffectManager.class);
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            new SleepEffectStrategy().apply(ctx(req, mapper.createObjectNode(), mgr, headsRandomizer));
            verify(mgr).applyStatus(req.getDefender(), StatusCondition.ASLEEP, req.getContext());
        }

        @Test
        void paralyze_calls_status_manager_with_paralyzed_condition() {
            StatusEffectManager mgr = mock(StatusEffectManager.class);
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            new ParalyzeEffectStrategy().apply(ctx(req, mapper.createObjectNode(), mgr, headsRandomizer));
            verify(mgr).applyStatus(req.getDefender(), StatusCondition.PARALYZED, req.getContext());
        }

        @Test
        void confuse_calls_status_manager_with_confused_condition() {
            StatusEffectManager mgr = mock(StatusEffectManager.class);
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            new ConfuseEffectStrategy().apply(ctx(req, mapper.createObjectNode(), mgr, headsRandomizer));
            verify(mgr).applyStatus(req.getDefender(), StatusCondition.CONFUSED, req.getContext());
        }

        @Test
        void status_strategy_is_noop_when_defender_is_null() {
            StatusEffectManager mgr = mock(StatusEffectManager.class);
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.setDefender(null);
            new PoisonEffectStrategy().apply(ctx(req, mapper.createObjectNode(), mgr, headsRandomizer));
            verifyNoInteractions(mgr);
        }

        @Test
        void status_strategy_is_noop_when_status_manager_is_null() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            // should not throw
            new PoisonEffectStrategy().apply(ctx(req, mapper.createObjectNode(), null, headsRandomizer));
        }
    }

    // -------------------------------------------------------------------------
    // Ignore flag strategies
    // -------------------------------------------------------------------------

    @Test
    void ignore_resistance_sets_flag() {
        assertThat(new IgnoreResistanceStrategy().type()).isEqualTo(EffectType.IGNORE_RESISTANCE);
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        new IgnoreResistanceStrategy().apply(ctx(req, mapper.createObjectNode(), null, headsRandomizer));
        assertThat(req.isIgnoreResistance()).isTrue();
    }

    @Test
    void ignore_defender_effects_sets_flag() {
        assertThat(new IgnoreDefenderEffectsStrategy().type()).isEqualTo(EffectType.IGNORE_DEFENDER_EFFECTS);
        AttackRequest req = baseRequest(DamageType.PLUS, 30);
        new IgnoreDefenderEffectsStrategy().apply(ctx(req, mapper.createObjectNode(), null, headsRandomizer));
        assertThat(req.isIgnoreDefenderEffects()).isTrue();
    }

    // -------------------------------------------------------------------------
    // FlipTailsFailStrategy
    // -------------------------------------------------------------------------

    @Nested
    class FlipTailsFailTest {

        @Test
        void type_is_flip_tails_fail() {
            assertThat(new FlipTailsFailStrategy().type()).isEqualTo(EffectType.FLIP_TAILS_FAIL);
        }

        @Test
        void tails_zeroes_all_damage_fields() {
            AttackRequest req = baseRequest(DamageType.PLUS, 40);
            req.setBaseDamage(40);
            req.setBonusDamage(20);
            req.setCurrentDamage(60);
            new FlipTailsFailStrategy().apply(ctx(req, mapper.createObjectNode(), null, tailsRandomizer));
            assertThat(req.getBaseDamage()).isZero();
            assertThat(req.getBonusDamage()).isZero();
            assertThat(req.getCurrentDamage()).isZero();
        }

        @Test
        void heads_leaves_damage_unchanged() {
            AttackRequest req = baseRequest(DamageType.PLUS, 40);
            req.setBaseDamage(40);
            req.setBonusDamage(20);
            new FlipTailsFailStrategy().apply(ctx(req, mapper.createObjectNode(), null, headsRandomizer));
            assertThat(req.getBaseDamage()).isEqualTo(40);
            assertThat(req.getBonusDamage()).isEqualTo(20);
        }
    }

    // -------------------------------------------------------------------------
    // FlipCoinsTimesDamageStrategy
    // -------------------------------------------------------------------------

    @Nested
    class FlipCoinsTimesDamageTest {

        @Test
        void type_is_flip_coins_times_damage() {
            assertThat(new FlipCoinsTimesDamageStrategy().type()).isEqualTo(EffectType.FLIP_COINS_TIMES_DAMAGE);
        }

        @Test
        void plus_attack_bonus_equals_heads_times_per_heads() {
            // 3 coins all HEADS, perHeads=10, PLUS → bonusDamage = 30
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("coins", 3).put("perHeads", 10);
            new FlipCoinsTimesDamageStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isEqualTo(30);
        }

        @Test
        void times_attack_bonus_equals_heads_count_not_per_heads() {
            // 2 coins all HEADS, perHeads=20, TIMES → bonusDamage = 2 (the multiplier, not 40)
            AttackRequest req = baseRequest(DamageType.TIMES, 20);
            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("perHeads", 20);
            new FlipCoinsTimesDamageStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isEqualTo(2);
        }

        @Test
        void until_tails_stops_on_first_tails_and_counts_prior_heads() {
            // Sequence: HEADS, HEADS, TAILS → 2 heads, PLUS, perHeads=20 → bonusDamage = 40
            QueuedRandomizer rand = new QueuedRandomizer(CoinResult.HEADS, CoinResult.HEADS, CoinResult.TAILS);
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode()
                .put("coins", 0).put("perHeads", 20).put("untilTails", true);
            new FlipCoinsTimesDamageStrategy().apply(ctx(req, params, null, rand));
            assertThat(req.getBonusDamage()).isEqualTo(40);
        }

        @Test
        void all_tails_results_in_zero_bonus() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("coins", 3).put("perHeads", 20);
            new FlipCoinsTimesDamageStrategy().apply(ctx(req, params, null, tailsRandomizer));
            assertThat(req.getBonusDamage()).isZero();
        }
    }

    // -------------------------------------------------------------------------
    // FlipTailsSelfDamageStrategy
    // -------------------------------------------------------------------------

    @Nested
    class FlipTailsSelfDamageTest {

        @Test
        void type_is_flip_tails_self_damage() {
            assertThat(new FlipTailsSelfDamageStrategy().type()).isEqualTo(EffectType.FLIP_TAILS_SELF_DAMAGE);
        }

        @Test
        void tails_damages_attacker() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            ObjectNode params = mapper.createObjectNode().put("amount", 20);
            new FlipTailsSelfDamageStrategy().apply(ctx(req, params, null, tailsRandomizer));
            assertThat(req.getAttacker().getDamage()).isEqualTo(20);
        }

        @Test
        void heads_does_not_damage_attacker() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            ObjectNode params = mapper.createObjectNode().put("amount", 20);
            new FlipTailsSelfDamageStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getDamage()).isZero();
        }

        @Test
        void tails_with_zero_amount_does_not_damage_attacker() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            ObjectNode params = mapper.createObjectNode().put("amount", 0);
            new FlipTailsSelfDamageStrategy().apply(ctx(req, params, null, tailsRandomizer));
            assertThat(req.getAttacker().getDamage()).isZero();
        }
    }

    // -------------------------------------------------------------------------
    // DamagePerOwnEnergyStrategy
    // -------------------------------------------------------------------------

    @Nested
    class DamagePerOwnEnergyTest {

        @Test
        void type_is_damage_per_own_energy() {
            assertThat(new DamagePerOwnEnergyStrategy().type()).isEqualTo(EffectType.DAMAGE_PER_OWN_ENERGY);
        }

        @Test
        void plus_attack_adds_per_energy_times_count() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().getAttachedEnergies().add("xy1-132");
            req.getAttacker().getAttachedEnergies().add("xy1-132");
            req.getAttacker().getAttachedEnergies().add("xy1-132");
            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            new DamagePerOwnEnergyStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isEqualTo(30);
        }

        @Test
        void times_attack_sets_bonus_to_count_only_not_count_times_per_energy() {
            AttackRequest req = baseRequest(DamageType.TIMES, 20);
            req.getAttacker().getAttachedEnergies().add("xy1-132");
            req.getAttacker().getAttachedEnergies().add("xy1-132");
            ObjectNode params = mapper.createObjectNode().put("perEnergy", 20).put("energyType", "ANY");
            new DamagePerOwnEnergyStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isEqualTo(2);
        }

        @Test
        void empty_energies_leaves_bonus_unchanged() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            new DamagePerOwnEnergyStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isZero();
        }

        @Test
        void zero_per_energy_leaves_bonus_unchanged() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().getAttachedEnergies().add("xy1-132");
            ObjectNode params = mapper.createObjectNode().put("perEnergy", 0).put("energyType", "ANY");
            new DamagePerOwnEnergyStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isZero();
        }
    }

    // -------------------------------------------------------------------------
    // BonusIfDefenderIsExStrategy
    // -------------------------------------------------------------------------

    @Nested
    class BonusIfDefenderIsExTest {

        @Test
        void type_is_bonus_if_defender_is_ex() {
            assertThat(new BonusIfDefenderIsExStrategy().type()).isEqualTo(EffectType.BONUS_IF_DEFENDER_IS_EX);
        }

        @Test
        void ex_defender_adds_bonus_to_bonus_damage() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            req.getDefender().setEx(true);
            ObjectNode params = mapper.createObjectNode().put("bonus", 20);
            new BonusIfDefenderIsExStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isEqualTo(20);
        }

        @Test
        void non_ex_defender_adds_no_bonus() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            req.getDefender().setEx(false);
            ObjectNode params = mapper.createObjectNode().put("bonus", 20);
            new BonusIfDefenderIsExStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isZero();
        }

        @Test
        void null_defender_is_noop() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            req.setDefender(null);
            ObjectNode params = mapper.createObjectNode().put("bonus", 20);
            new BonusIfDefenderIsExStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getBonusDamage()).isZero();
        }
    }

    // -------------------------------------------------------------------------
    // DirectDamageCountersStrategy
    // -------------------------------------------------------------------------

    @Nested
    class DirectDamageCountersTest {

        @Test
        void type_is_direct_damage_counters() {
            assertThat(new DirectDamageCountersStrategy().type()).isEqualTo(EffectType.DIRECT_DAMAGE_COUNTERS);
        }

        @Test
        void applies_damage_directly_to_defender_bypassing_modifiers() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            new DirectDamageCountersStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getDefender().getDamage()).isEqualTo(30);
            assertThat(req.getResult().isDirect()).isTrue();
            assertThat(req.getDamagedTargets()).contains(req.getDefender());
        }

        @Test
        void zero_amount_is_noop() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("amount", 0);
            new DirectDamageCountersStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getDefender().getDamage()).isZero();
            assertThat(req.getResult().isDirect()).isFalse();
        }

        @Test
        void null_defender_is_noop() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.setDefender(null);
            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            // should not throw
            new DirectDamageCountersStrategy().apply(ctx(req, params, null, headsRandomizer));
        }
    }

    // -------------------------------------------------------------------------
    // BenchDamageStrategy
    // -------------------------------------------------------------------------

    @Test
    void bench_damage_strategy_type_and_apply_is_noop_placeholder() {
        assertThat(new BenchDamageStrategy().type()).isEqualTo(EffectType.BENCH_DAMAGE);
        AttackRequest req = baseRequest(DamageType.PLUS, 0);
        req.getDefender().applyDamage(10);
        int before = req.getDefender().getDamage();
        new BenchDamageStrategy().apply(ctx(req, mapper.createObjectNode(), null, headsRandomizer));
        assertThat(req.getDefender().getDamage()).isEqualTo(before);
    }

    // -------------------------------------------------------------------------
    // HealSelfStrategy
    // -------------------------------------------------------------------------

    @Nested
    class HealSelfTest {

        @Test
        void heal_all_removes_all_damage() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().applyDamage(60);
            ObjectNode params = mapper.createObjectNode().put("all", true).put("removeStatus", false);
            new HealSelfStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getDamage()).isZero();
            assertThat(req.getAttacker().getCurrentHp()).isEqualTo(req.getAttacker().getMaxHp());
        }

        @Test
        void remove_status_clears_status_conditions() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().getStatusConditions().add(StatusCondition.POISONED);
            req.getAttacker().getStatusConditions().add(StatusCondition.BURNED);
            req.getAttacker().applyDamage(20);
            ObjectNode params = mapper.createObjectNode().put("amount", 10).put("removeStatus", true);
            new HealSelfStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getStatusConditions()).isEmpty();
        }

        @Test
        void heal_cannot_exceed_max_hp() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().applyDamage(10);
            ObjectNode params = mapper.createObjectNode().put("amount", 999).put("removeStatus", false);
            new HealSelfStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getDamage()).isZero();
        }
    }

    // -------------------------------------------------------------------------
    // HealOwnPokemonStrategy
    // -------------------------------------------------------------------------

    @Nested
    class HealOwnPokemonTest {

        @Test
        void type_is_heal_own_pokemon() {
            assertThat(new HealOwnPokemonStrategy().type()).isEqualTo(EffectType.HEAL_OWN_POKEMON);
        }

        @Test
        void scope_all_heals_active_and_all_bench() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().applyDamage(40);
            InPlayPokemon benched = pokemon("xy1-bench");
            benched.applyDamage(30);
            req.getContext().getPlayerBoard(ATTACKER_ID).getBench().add(benched);
            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "ALL");
            new HealOwnPokemonStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getDamage()).isEqualTo(20);
            assertThat(benched.getDamage()).isEqualTo(10);
        }

        @Test
        void scope_bench_heals_first_bench_pokemon_and_not_active() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().applyDamage(40);
            InPlayPokemon benched = pokemon("xy1-bench");
            benched.applyDamage(30);
            req.getContext().getPlayerBoard(ATTACKER_ID).getBench().add(benched);
            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "BENCH");
            new HealOwnPokemonStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getDamage()).isEqualTo(40); // unchanged
            assertThat(benched.getDamage()).isEqualTo(10);
        }

        @Test
        void scope_any_heals_active_only() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().applyDamage(50);
            InPlayPokemon benched = pokemon("xy1-bench");
            benched.applyDamage(30);
            req.getContext().getPlayerBoard(ATTACKER_ID).getBench().add(benched);
            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "ANY");
            new HealOwnPokemonStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getDamage()).isEqualTo(30);
            assertThat(benched.getDamage()).isEqualTo(30); // unchanged
        }

        @Test
        void zero_amount_is_noop() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getAttacker().applyDamage(40);
            ObjectNode params = mapper.createObjectNode().put("amount", 0).put("scope", "ALL");
            new HealOwnPokemonStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getAttacker().getDamage()).isEqualTo(40);
        }
    }

    // -------------------------------------------------------------------------
    // DiscardEnergyDefenderStrategy
    // -------------------------------------------------------------------------

    @Nested
    class DiscardEnergyDefenderTest {

        @Test
        void type_is_discard_energy_defender() {
            assertThat(new DiscardEnergyDefenderStrategy().type()).isEqualTo(EffectType.DISCARD_ENERGY_DEFENDER);
        }

        @Test
        void discards_one_energy_from_defender_without_flip() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            req.getDefender().getAttachedEnergies().add("xy1-132");
            req.getDefender().getAttachedEnergies().add("xy1-132");
            ObjectNode params = mapper.createObjectNode()
                .put("count", 1).put("energyType", "ANY").put("requireFlip", false);
            new DiscardEnergyDefenderStrategy().apply(ctx(req, params, null, headsRandomizer));
            PlayerBoard defBoard = req.getContext().getOpponentBoard(ATTACKER_ID);
            assertThat(req.getDefender().getAttachedEnergies()).hasSize(1);
            assertThat(defBoard.getDiscardPile()).hasSize(1);
        }

        @Test
        void require_flip_heads_proceeds_with_discard() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            req.getDefender().getAttachedEnergies().add("xy1-132");
            ObjectNode params = mapper.createObjectNode()
                .put("count", 1).put("energyType", "ANY").put("requireFlip", true);
            new DiscardEnergyDefenderStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getDefender().getAttachedEnergies()).isEmpty();
        }

        @Test
        void require_flip_tails_skips_discard() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            req.getDefender().getAttachedEnergies().add("xy1-132");
            ObjectNode params = mapper.createObjectNode()
                .put("count", 1).put("energyType", "ANY").put("requireFlip", true);
            new DiscardEnergyDefenderStrategy().apply(ctx(req, params, null, tailsRandomizer));
            assertThat(req.getDefender().getAttachedEnergies()).hasSize(1);
        }

        @Test
        void no_energy_on_defender_is_noop() {
            AttackRequest req = baseRequest(DamageType.PLUS, 30);
            ObjectNode params = mapper.createObjectNode()
                .put("count", 1).put("energyType", "ANY").put("requireFlip", false);
            new DiscardEnergyDefenderStrategy().apply(ctx(req, params, null, headsRandomizer));
            PlayerBoard defBoard = req.getContext().getOpponentBoard(ATTACKER_ID);
            assertThat(defBoard.getDiscardPile()).isEmpty();
        }
    }

    // -------------------------------------------------------------------------
    // SwitchSelfWithBenchStrategy
    // -------------------------------------------------------------------------

    @Nested
    class SwitchSelfWithBenchTest {

        @Test
        void type_is_switch_self_with_bench() {
            assertThat(new SwitchSelfWithBenchStrategy().type()).isEqualTo(EffectType.SWITCH_SELF_WITH_BENCH);
        }

        @Test
        void queues_switch_and_sets_await_flag_when_attacker_has_bench() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getContext().getPlayerBoard(ATTACKER_ID).getBench().add(pokemon("xy1-bench"));
            ObjectNode params = mapper.createObjectNode().put("forceOpponentSwitch", false);
            new SwitchSelfWithBenchStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().isAwaitingSwitchSelection()).isTrue();
            assertThat(req.getContext().getPendingSwitches()).hasSize(1);
        }

        @Test
        void does_nothing_when_bench_is_empty() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("forceOpponentSwitch", false);
            new SwitchSelfWithBenchStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().isAwaitingSwitchSelection()).isFalse();
            assertThat(req.getContext().getPendingSwitches()).isEmpty();
        }

        @Test
        void force_opponent_switch_queues_both_players_when_both_have_bench() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getContext().getPlayerBoard(ATTACKER_ID).getBench().add(pokemon("xy1-bench-att"));
            req.getContext().getPlayerBoard(DEFENDER_ID).getBench().add(pokemon("xy1-bench-def"));
            ObjectNode params = mapper.createObjectNode().put("forceOpponentSwitch", true);
            new SwitchSelfWithBenchStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().getPendingSwitches()).hasSize(2);
        }

        @Test
        void skip_self_with_force_opponent_queues_only_defender() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getContext().getPlayerBoard(DEFENDER_ID).getBench().add(pokemon("xy1-bench-def"));
            ObjectNode params = mapper.createObjectNode()
                .put("forceOpponentSwitch", true).put("skipSelf", true);
            new SwitchSelfWithBenchStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().getPendingSwitches()).hasSize(1);
            assertThat(req.getContext().getPendingSwitches().peek().getPlayerId()).isEqualTo(DEFENDER_ID);
        }
    }

    // -------------------------------------------------------------------------
    // AttachDiscardEnergyOnFlipStrategy
    // -------------------------------------------------------------------------

    @Nested
    class AttachDiscardEnergyOnFlipTest {

        @Test
        void type_is_attach_discard_energy_on_flip() {
            assertThat(new AttachDiscardEnergyOnFlipStrategy().type())
                .isEqualTo(EffectType.ATTACH_DISCARD_ENERGY_ON_FLIP);
        }

        @Test
        void zero_coins_param_is_noop() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("coins", 0).put("energyType", "ANY");
            new AttachDiscardEnergyOnFlipStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().isAwaitingAttachSelection()).isFalse();
            assertThat(req.getContext().getPendingEvents()).isEmpty();
        }

        @Test
        void all_tails_publishes_noop_no_heads_event() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("energyType", "ANY");
            new AttachDiscardEnergyOnFlipStrategy().apply(ctx(req, params, null, tailsRandomizer));
            assertThat(req.getContext().isAwaitingAttachSelection()).isFalse();
            boolean hasNoop = req.getContext().getPendingEvents().stream()
                .anyMatch(e -> "ATTACH_FROM_DISCARD_NOOP".equals(e.getEventType()));
            assertThat(hasNoop).isTrue();
        }

        @Test
        void heads_but_no_matching_energy_in_discard_does_not_await_selection() {
            // With an empty energyProfileLookup, findMatchingEnergies returns empty → NO_ENERGY noop
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getContext().getPlayerBoard(ATTACKER_ID).getDiscardPile().add("xy1-132");
            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "ANY");
            new AttachDiscardEnergyOnFlipStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().isAwaitingAttachSelection()).isFalse();
        }
    }

    // -------------------------------------------------------------------------
    // SearchDeckPokemonStrategy
    // -------------------------------------------------------------------------

    @Nested
    class SearchDeckPokemonTest {

        @Test
        void type_is_search_deck_pokemon() {
            assertThat(new SearchDeckPokemonStrategy().type()).isEqualTo(EffectType.SEARCH_DECK_POKEMON);
        }

        @Test
        void empty_deck_emits_deck_search_noop_event() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon");
            new SearchDeckPokemonStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().isAwaitingDeckSearchSelection()).isFalse();
            boolean hasNoop = req.getContext().getPendingEvents().stream()
                .anyMatch(e -> "DECK_SEARCH_NOOP".equals(e.getEventType()));
            assertThat(hasNoop).isTrue();
        }

        @Test
        void null_card_lookup_emits_noop_without_throwing() {
            AttackRequest req = baseRequest(DamageType.PLUS, 0);
            req.getContext().getPlayerBoard(ATTACKER_ID).getDeck().add("xy1-1");
            req.getContext().setCardLookup(null);
            ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon");
            new SearchDeckPokemonStrategy().apply(ctx(req, params, null, headsRandomizer));
            assertThat(req.getContext().isAwaitingDeckSearchSelection()).isFalse();
        }
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private AttackRequest baseRequest(DamageType damageType, int baseDamage) {
        InPlayPokemon attacker = pokemon("xy1-attacker");
        InPlayPokemon defender = pokemon("xy1-defender");
        AttackDefinition def = AttackDefinition.builder()
            .name("TestAttack").baseDamage(baseDamage).damageType(damageType).build();
        GameBoard board = new GameBoard();
        board.setPlayer1Board(PlayerBoard.builder().userId(ATTACKER_ID).active(attacker).build());
        board.setPlayer2Board(PlayerBoard.builder().userId(DEFENDER_ID).active(defender).build());
        GameContext gameCtx = GameContext.builder().gameId(99L).board(board).build();
        gameCtx.setPlayer1Id(ATTACKER_ID);
        gameCtx.setPlayer2Id(DEFENDER_ID);
        return AttackRequest.builder()
            .context(gameCtx)
            .attackerPlayerId(ATTACKER_ID)
            .attacker(attacker)
            .defender(defender)
            .attack(def)
            .attackerCardId("xy1-attacker")
            .build();
    }

    private InPlayPokemon pokemon(String cardId) {
        return InPlayPokemon.builder()
            .cardId(cardId)
            .name(cardId)
            .maxHp(120)
            .currentHp(120)
            .build();
    }

    private EffectContext ctx(AttackRequest req, ObjectNode params,
                              StatusEffectManager mgr, RandomizerPort rand) {
        return new EffectContext(req, params, mgr, rand);
    }

    private static class DeterministicRandomizer implements RandomizerPort {
        private final CoinResult result;
        DeterministicRandomizer(CoinResult result) { this.result = result; }
        @Override public void shuffle(List<?> list) {}
        @Override public CoinResult flipCoin() { return result; }
    }

    private static class QueuedRandomizer implements RandomizerPort {
        private final Queue<CoinResult> queue = new LinkedList<>();
        QueuedRandomizer(CoinResult... results) {
            for (CoinResult r : results) queue.add(r);
        }
        @Override public void shuffle(List<?> list) {}
        @Override public CoinResult flipCoin() {
            CoinResult r = queue.poll();
            return r != null ? r : CoinResult.TAILS;
        }
    }
}
