package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import com.fasterxml.jackson.databind.node.MissingNode;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class StatusEffectStrategiesTest {

    @Mock
    private StatusEffectManager statusManager;

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>())
            .build();
    }

    private GameContext ctx() {
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L).build();
    }

    private EffectContext ec(InPlayPokemon attacker, InPlayPokemon defender, StatusEffectManager manager) {
        GameContext game = ctx();
        AttackRequest req = AttackRequest.builder()
            .attacker(attacker).defender(defender).context(game).build();
        return new EffectContext(req, MissingNode.getInstance(), manager, null);
    }

    // =====================================================================
    //  PoisonEffectStrategy
    // =====================================================================
    @Nested
    class PoisonEffectStrategyTests {
        private final PoisonEffectStrategy strategy = new PoisonEffectStrategy();

        @Test
        void type_is_apply_poisoned() {
            assertThat(strategy.type()).isEqualTo(EffectType.APPLY_POISONED);
        }

        @Test
        void apply_calls_status_manager_with_poisoned() {
            InPlayPokemon defender = pkmn("defender");
            EffectContext ctx = ec(pkmn("attacker"), defender, statusManager);

            strategy.apply(ctx);

            verify(statusManager).applyStatus(defender, StatusCondition.POISONED, ctx.game());
        }

        @Test
        void apply_skips_when_defender_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), null, statusManager);

            strategy.apply(ctx);

            verify(statusManager, never()).applyStatus(any(), any(), any());
        }

        @Test
        void apply_does_not_throw_when_status_manager_is_null() {
            InPlayPokemon defender = pkmn("defender");
            EffectContext ctx = ec(pkmn("attacker"), defender, null);

            strategy.apply(ctx); // should not throw
        }
    }

    // =====================================================================
    //  BurnEffectStrategy
    // =====================================================================
    @Nested
    class BurnEffectStrategyTests {
        private final BurnEffectStrategy strategy = new BurnEffectStrategy();

        @Test
        void type_is_apply_burned() {
            assertThat(strategy.type()).isEqualTo(EffectType.APPLY_BURNED);
        }

        @Test
        void apply_calls_status_manager_with_burned() {
            InPlayPokemon defender = pkmn("defender");
            EffectContext ctx = ec(pkmn("attacker"), defender, statusManager);

            strategy.apply(ctx);

            verify(statusManager).applyStatus(defender, StatusCondition.BURNED, ctx.game());
        }

        @Test
        void apply_skips_when_defender_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), null, statusManager);

            strategy.apply(ctx);

            verify(statusManager, never()).applyStatus(any(), any(), any());
        }

        @Test
        void apply_does_not_throw_when_status_manager_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), pkmn("defender"), null);

            strategy.apply(ctx);
        }
    }

    // =====================================================================
    //  SleepEffectStrategy
    // =====================================================================
    @Nested
    class SleepEffectStrategyTests {
        private final SleepEffectStrategy strategy = new SleepEffectStrategy();

        @Test
        void type_is_apply_asleep() {
            assertThat(strategy.type()).isEqualTo(EffectType.APPLY_ASLEEP);
        }

        @Test
        void apply_calls_status_manager_with_asleep() {
            InPlayPokemon defender = pkmn("defender");
            EffectContext ctx = ec(pkmn("attacker"), defender, statusManager);

            strategy.apply(ctx);

            verify(statusManager).applyStatus(defender, StatusCondition.ASLEEP, ctx.game());
        }

        @Test
        void apply_skips_when_defender_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), null, statusManager);

            strategy.apply(ctx);

            verify(statusManager, never()).applyStatus(any(), any(), any());
        }

        @Test
        void apply_does_not_throw_when_status_manager_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), pkmn("defender"), null);

            strategy.apply(ctx);
        }
    }

    // =====================================================================
    //  ParalyzeEffectStrategy
    // =====================================================================
    @Nested
    class ParalyzeEffectStrategyTests {
        private final ParalyzeEffectStrategy strategy = new ParalyzeEffectStrategy();

        @Test
        void type_is_apply_paralyzed() {
            assertThat(strategy.type()).isEqualTo(EffectType.APPLY_PARALYZED);
        }

        @Test
        void apply_calls_status_manager_with_paralyzed() {
            InPlayPokemon defender = pkmn("defender");
            EffectContext ctx = ec(pkmn("attacker"), defender, statusManager);

            strategy.apply(ctx);

            verify(statusManager).applyStatus(defender, StatusCondition.PARALYZED, ctx.game());
        }

        @Test
        void apply_skips_when_defender_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), null, statusManager);

            strategy.apply(ctx);

            verify(statusManager, never()).applyStatus(any(), any(), any());
        }

        @Test
        void apply_does_not_throw_when_status_manager_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), pkmn("defender"), null);

            strategy.apply(ctx);
        }
    }

    // =====================================================================
    //  ConfuseEffectStrategy
    // =====================================================================
    @Nested
    class ConfuseEffectStrategyTests {
        private final ConfuseEffectStrategy strategy = new ConfuseEffectStrategy();

        @Test
        void type_is_apply_confused() {
            assertThat(strategy.type()).isEqualTo(EffectType.APPLY_CONFUSED);
        }

        @Test
        void apply_calls_status_manager_with_confused() {
            InPlayPokemon defender = pkmn("defender");
            EffectContext ctx = ec(pkmn("attacker"), defender, statusManager);

            strategy.apply(ctx);

            verify(statusManager).applyStatus(defender, StatusCondition.CONFUSED, ctx.game());
        }

        @Test
        void apply_skips_when_defender_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), null, statusManager);

            strategy.apply(ctx);

            verify(statusManager, never()).applyStatus(any(), any(), any());
        }

        @Test
        void apply_does_not_throw_when_status_manager_is_null() {
            EffectContext ctx = ec(pkmn("attacker"), pkmn("defender"), null);

            strategy.apply(ctx);
        }
    }
}
