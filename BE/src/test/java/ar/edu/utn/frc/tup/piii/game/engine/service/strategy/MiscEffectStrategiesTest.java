package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MiscEffectStrategiesTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    private final ObjectMapper mapper = new ObjectMapper();

    @Mock
    private RandomizerPort randomizer;

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>())
            .build();
    }

    private InPlayPokemon pkmnWithDamage(String id, int maxHp, int damage) {
        int currentHp = maxHp - damage;
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(maxHp).currentHp(currentHp).damage(damage)
            .attachedEnergies(new ArrayList<>())
            .build();
    }

    private GameContext gameCtx(PlayerBoard p1Board, PlayerBoard p2Board) {
        return GameContext.builder()
            .gameId(99L)
            .player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1Board).player2Board(p2Board).build())
            .build();
    }

    private EffectContext ec(GameContext game, InPlayPokemon attacker, InPlayPokemon defender,
                             ObjectNode params) {
        AttackRequest req = AttackRequest.builder()
            .context(game)
            .attackerPlayerId(P1)
            .attacker(attacker)
            .defender(defender)
            .attackerCardId(attacker != null ? attacker.getCardId() : null)
            .attack(AttackDefinition.builder().name("TestAttack").build())
            .build();
        return new EffectContext(req, params, null, randomizer);
    }

    // =====================================================================
    //  IgnoreWeaknessStrategy
    // =====================================================================
    @Nested
    class IgnoreWeaknessStrategyTests {
        private final IgnoreWeaknessStrategy strategy = new IgnoreWeaknessStrategy();

        @Test
        void type_is_ignore_weakness() {
            assertThat(strategy.type()).isEqualTo(EffectType.IGNORE_WEAKNESS);
        }

        @Test
        void apply_sets_ignore_weakness_true() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .context(game).ignoreWeakness(false).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.isIgnoreWeakness()).isTrue();
        }

        @Test
        void apply_does_not_affect_other_flags() {
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .context(null).ignoreResistance(false).ignoreDefenderEffects(false).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.isIgnoreResistance()).isFalse();
            assertThat(req.isIgnoreDefenderEffects()).isFalse();
        }
    }

    // =====================================================================
    //  IgnoreResistanceStrategy
    // =====================================================================
    @Nested
    class IgnoreResistanceStrategyTests {
        private final IgnoreResistanceStrategy strategy = new IgnoreResistanceStrategy();

        @Test
        void type_is_ignore_resistance() {
            assertThat(strategy.type()).isEqualTo(EffectType.IGNORE_RESISTANCE);
        }

        @Test
        void apply_sets_ignore_resistance_true() {
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .context(null).ignoreResistance(false).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.isIgnoreResistance()).isTrue();
        }

        @Test
        void apply_does_not_affect_other_flags() {
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .context(null).ignoreWeakness(false).ignoreDefenderEffects(false).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.isIgnoreWeakness()).isFalse();
            assertThat(req.isIgnoreDefenderEffects()).isFalse();
        }
    }

    // =====================================================================
    //  IgnoreDefenderEffectsStrategy
    // =====================================================================
    @Nested
    class IgnoreDefenderEffectsStrategyTests {
        private final IgnoreDefenderEffectsStrategy strategy = new IgnoreDefenderEffectsStrategy();

        @Test
        void type_is_ignore_defender_effects() {
            assertThat(strategy.type()).isEqualTo(EffectType.IGNORE_DEFENDER_EFFECTS);
        }

        @Test
        void apply_sets_ignore_defender_effects_true() {
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .context(null).ignoreDefenderEffects(false).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.isIgnoreDefenderEffects()).isTrue();
        }

        @Test
        void apply_does_not_affect_other_flags() {
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .context(null).ignoreWeakness(false).ignoreResistance(false).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.isIgnoreWeakness()).isFalse();
            assertThat(req.isIgnoreResistance()).isFalse();
        }
    }

    // =====================================================================
    //  FlipHeadsBonusDamageStrategy
    // =====================================================================
    @Nested
    class FlipHeadsBonusDamageStrategyTests {
        private final FlipHeadsBonusDamageStrategy strategy = new FlipHeadsBonusDamageStrategy();

        @Test
        void type_is_flip_heads_bonus_damage() {
            assertThat(strategy.type()).isEqualTo(EffectType.FLIP_HEADS_BONUS_DAMAGE);
        }

        @Test
        void heads_adds_bonus_to_request() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("bonus", 30);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1)
                .context(game).bonusDamage(0)
                .attack(AttackDefinition.builder().name("Psybeam").build())
                .build();
            EffectContext ctx = new EffectContext(req, params, null, randomizer);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(30);
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("COIN_FLIP");
        }

        @Test
        void tails_does_not_add_bonus() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("bonus", 30);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1)
                .context(game).bonusDamage(0)
                .attack(AttackDefinition.builder().name("Psybeam").build())
                .build();
            EffectContext ctx = new EffectContext(req, params, null, randomizer);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(0);
        }

        @Test
        void heads_accumulates_with_existing_bonus() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("bonus", 20);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1)
                .context(game).bonusDamage(10)
                .attack(AttackDefinition.builder().name("Psybeam").build())
                .build();
            EffectContext ctx = new EffectContext(req, params, null, randomizer);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(30); // 10 + 20
        }

        @Test
        void null_game_does_not_crash_but_no_events() {
            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("bonus", 30);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1)
                .context(null).bonusDamage(0)
                .attack(AttackDefinition.builder().name("Psybeam").build())
                .build();
            EffectContext ctx = new EffectContext(req, params, null, randomizer);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(30);
        }

        @Test
        void null_attack_does_not_crash_in_event_payload() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("bonus", 20);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1)
                .context(game).attack(null).bonusDamage(0)
                .build();
            EffectContext ctx = new EffectContext(req, params, null, randomizer);

            strategy.apply(ctx); // should not throw

            assertThat(game.getPendingEvents()).hasSize(1);
        }
    }

    // =====================================================================
    //  DamagePerOwnBenchStrategy
    // =====================================================================
    @Nested
    class DamagePerOwnBenchStrategyTests {
        private final DamagePerOwnBenchStrategy strategy = new DamagePerOwnBenchStrategy();

        @Test
        void type_is_damage_per_own_bench() {
            assertThat(strategy.type()).isEqualTo(EffectType.DAMAGE_PER_OWN_BENCH);
        }

        @Test
        void sets_bonus_to_bench_count() {
            InPlayPokemon attacker = pkmn("raichu");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(pkmn("pikachu"));
            b1.getBench().add(pkmn("eevee"));
            b1.getBench().add(pkmn("jolteon"));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).bonusDamage(0).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(3);
        }

        @Test
        void sets_bonus_to_zero_when_bench_is_empty() {
            InPlayPokemon attacker = pkmn("raichu");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).bonusDamage(5).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(0);
        }

        @Test
        void sets_bonus_to_zero_when_bench_is_null() {
            InPlayPokemon attacker = pkmn("raichu");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.setBench(null);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).bonusDamage(0).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(0);
        }

        @Test
        void returns_early_when_attacker_board_is_null() {
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("raichu")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(null).bonusDamage(5).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode(), null, null);

            strategy.apply(ctx);

            assertThat(req.getBonusDamage()).isEqualTo(5); // unchanged
        }
    }

    // =====================================================================
    //  BenchDamageStrategy
    // =====================================================================
    @Nested
    class BenchDamageStrategyTests {
        private final BenchDamageStrategy strategy = new BenchDamageStrategy();

        @Test
        void type_is_bench_damage() {
            assertThat(strategy.type()).isEqualTo(EffectType.BENCH_DAMAGE);
        }

        @Test
        void apply_is_a_noop() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            InPlayPokemon benched = pkmn("benched");
            b1.getBench().add(benched);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            EffectContext ctx = ec(game, pkmn("atk"), pkmn("def"), mapper.createObjectNode());

            strategy.apply(ctx);

            // No damage applied to any pokemon, no events
            assertThat(benched.getDamage()).isEqualTo(0);
            assertThat(game.getPendingEvents()).isEmpty();
        }
    }

    // =====================================================================
    //  DirectDamageCountersStrategy
    // =====================================================================
    @Nested
    class DirectDamageCountersStrategyTests {
        private final DirectDamageCountersStrategy strategy = new DirectDamageCountersStrategy();

        @Test
        void type_is_direct_damage_counters() {
            assertThat(strategy.type()).isEqualTo(EffectType.DIRECT_DAMAGE_COUNTERS);
        }

        @Test
        void returns_early_when_defender_is_null() {
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(null).context(null).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode().put("amount", 30), null, null);

            strategy.apply(ctx); // should not throw
        }

        @Test
        void returns_early_when_amount_is_zero() {
            InPlayPokemon defender = pkmn("def");
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(defender).context(null).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode().put("amount", 0), null, null);

            strategy.apply(ctx);

            assertThat(defender.getDamage()).isEqualTo(0);
        }

        @Test
        void applies_damage_to_defender() {
            InPlayPokemon attacker = pkmn("atk");
            InPlayPokemon defender = pkmn("def");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 40);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(defender)
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(defender.getDamage()).isEqualTo(40);
            assertThat(defender.getCurrentHp()).isEqualTo(60);
        }

        @Test
        void sets_result_direct_to_true() {
            InPlayPokemon attacker = pkmn("atk");
            InPlayPokemon defender = pkmn("def");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 10);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(defender)
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(req.getResult().isDirect()).isTrue();
        }

        @Test
        void emits_damage_dealt_event_when_game_and_attacker_present() {
            InPlayPokemon attacker = pkmn("atk");
            InPlayPokemon defender = pkmn("def");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(defender)
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("DAMAGE_DEALT");
            assertThat(game.getPendingEvents().get(0).getPayload().get("direct")).isEqualTo(true);
            assertThat(game.getPendingEvents().get(0).getPayload().get("finalDamage")).isEqualTo(20);
        }

        @Test
        void no_event_when_game_is_null() {
            InPlayPokemon defender = pkmn("def");
            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(defender).context(null).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(defender.getDamage()).isEqualTo(30);
        }
    }

    // =====================================================================
    //  RecoilDamageStrategy
    // =====================================================================
    @Nested
    class RecoilDamageStrategyTests {
        private final RecoilDamageStrategy strategy = new RecoilDamageStrategy();

        @Test
        void type_is_recoil_damage() {
            assertThat(strategy.type()).isEqualTo(EffectType.RECOIL_DAMAGE);
        }

        @Test
        void returns_early_when_attacker_is_null() {
            AttackRequest req = AttackRequest.builder()
                .attacker(null).defender(pkmn("def")).context(null).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode().put("amount", 30), null, null);

            strategy.apply(ctx); // should not throw
        }

        @Test
        void returns_early_when_amount_is_zero() {
            InPlayPokemon attacker = pkmn("atk");
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def")).context(null).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode().put("amount", 0), null, null);

            strategy.apply(ctx);

            assertThat(attacker.getDamage()).isEqualTo(0);
        }

        @Test
        void applies_damage_to_attacker() {
            InPlayPokemon attacker = pkmn("charizard");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(attacker.getDamage()).isEqualTo(30);
            assertThat(attacker.getCurrentHp()).isEqualTo(70);
        }

        @Test
        void emits_damage_dealt_event_with_self_damage_cause() {
            InPlayPokemon attacker = pkmn("charizard");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 10);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("DAMAGE_DEALT");
            assertThat(game.getPendingEvents().get(0).getPayload().get("selfDamage")).isEqualTo(true);
            assertThat(game.getPendingEvents().get(0).getPayload().get("selfDamageCause")).isEqualTo("RECOIL");
        }

        @Test
        void no_event_when_game_is_null() {
            InPlayPokemon attacker = pkmn("charizard");
            ObjectNode params = mapper.createObjectNode().put("amount", 20);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def")).context(null).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(attacker.getDamage()).isEqualTo(20);
        }
    }

    // =====================================================================
    //  HealSelfStrategy
    // =====================================================================
    @Nested
    class HealSelfStrategyTests {
        private final HealSelfStrategy strategy = new HealSelfStrategy();

        @Test
        void type_is_heal_self() {
            assertThat(strategy.type()).isEqualTo(EffectType.HEAL_SELF);
        }

        @Test
        void returns_early_when_attacker_is_null() {
            AttackRequest req = AttackRequest.builder()
                .attacker(null).defender(pkmn("def")).context(null).build();
            EffectContext ctx = new EffectContext(req, mapper.createObjectNode().put("amount", 30), null, null);

            strategy.apply(ctx); // should not throw
        }

        @Test
        void heals_by_amount_param() {
            InPlayPokemon attacker = pkmnWithDamage("blastoise", 120, 60);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(attacker.getDamage()).isEqualTo(30);
            assertThat(attacker.getCurrentHp()).isEqualTo(90);
        }

        @Test
        void heals_all_damage_when_all_param_is_true() {
            InPlayPokemon attacker = pkmnWithDamage("blastoise", 120, 80);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("all", true);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(attacker.getDamage()).isEqualTo(0);
            assertThat(attacker.getCurrentHp()).isEqualTo(120);
        }

        @Test
        void heal_is_capped_at_actual_damage() {
            InPlayPokemon attacker = pkmnWithDamage("blastoise", 120, 10);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 50);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(attacker.getDamage()).isEqualTo(0);
            assertThat(attacker.getCurrentHp()).isEqualTo(120);
        }

        @Test
        void no_event_when_nothing_healed() {
            InPlayPokemon attacker = pkmn("blastoise"); // no damage
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void emits_pokemon_healed_event() {
            InPlayPokemon attacker = pkmnWithDamage("blastoise", 120, 40);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("POKEMON_HEALED");
            assertThat(game.getPendingEvents().get(0).getPayload().get("amount")).isEqualTo(20);
        }

        @Test
        void removes_status_conditions_when_remove_status_param_is_true() {
            InPlayPokemon attacker = pkmnWithDamage("blastoise", 120, 40);
            attacker.setStatusConditions(new HashSet<>(Set.of(StatusCondition.POISONED)));
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("removeStatus", true);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(attacker.getStatusConditions()).isEmpty();
        }

        @Test
        void does_not_remove_status_when_remove_status_param_is_false() {
            InPlayPokemon attacker = pkmnWithDamage("blastoise", 120, 40);
            attacker.setStatusConditions(new HashSet<>(Set.of(StatusCondition.BURNED)));
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("removeStatus", false);
            AttackRequest req = AttackRequest.builder()
                .attacker(attacker).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(attacker.getStatusConditions()).containsExactly(StatusCondition.BURNED);
        }
    }
}
