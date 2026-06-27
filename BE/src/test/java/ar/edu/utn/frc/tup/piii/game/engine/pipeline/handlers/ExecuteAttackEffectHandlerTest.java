package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.AttackEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.EffectStrategyRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.EffectType;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExecuteAttackEffectHandlerTest {

    @Mock private AttackEffectRepositoryPort effectRepository;
    @Mock private EffectStrategyRegistry strategyRegistry;

    private ExecuteAttackEffectHandler handler() {
        return new ExecuteAttackEffectHandler(effectRepository, strategyRegistry);
    }

    private InPlayPokemon pkmn() {
        return InPlayPokemon.builder()
            .instanceId("p-iid").cardId("xy1-1").maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctx() {
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L).build();
    }

    private AttackEffect effect(String attackName, String effectType) {
        AttackEffect e = new AttackEffect();
        e.setAttackName(attackName);
        e.setEffectType(effectType);
        return e;
    }

    private AttackRequest baseRequest(GameContext context) {
        return AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attackerCardId("xy1-1")
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(60).damageType(DamageType.FIXED).build())
            .context(context).build();
    }

    // ── skips entirely ────────────────────────────────────────────────────────

    @Test
    void skips_when_strategy_registry_is_null() {
        ExecuteAttackEffectHandler handler = new ExecuteAttackEffectHandler(effectRepository, null);
        AttackRequest req = baseRequest(ctx());

        handler.handle(req);

        verify(effectRepository, never()).findByCardId(any());
    }

    @Test
    void skips_when_attack_is_null() {
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attackerCardId("xy1-1").attack(null).context(ctx()).build();

        handler().handle(req);

        verify(effectRepository, never()).findByCardId(any());
    }

    // ── POST_DAMAGE strategy execution ────────────────────────────────────────

    @Test
    void applies_post_damage_strategy_for_matching_attack() {
        GameContext context = ctx();
        AttackEffect eff = effect("Tackle", "APPLY_POISONED");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));

        AttackEffectStrategy strategy = mock(AttackEffectStrategy.class);
        doReturn(strategy).when(strategyRegistry).resolve(any(EffectType.class));
        doReturn(null).when(strategyRegistry).buildContext(any(), any());

        handler().handle(baseRequest(context));

        verify(strategy).apply(any());
    }

    @Test
    void skips_effect_when_attack_name_does_not_match() {
        AttackEffect eff = effect("OtherMove", "APPLY_POISONED");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));

        handler().handle(baseRequest(ctx()));

        verify(strategyRegistry, never()).resolve(any(EffectType.class));
    }

    @Test
    void skips_effect_with_unknown_effect_type_string() {
        AttackEffect eff = effect("Tackle", "NOT_A_REAL_EFFECT");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));

        handler().handle(baseRequest(ctx()));

        verify(strategyRegistry, never()).resolve(any(EffectType.class));
    }

    @Test
    void skips_pre_damage_effects_in_post_damage_phase() {
        AttackEffect eff = effect("Tackle", "IGNORE_WEAKNESS"); // PRE_DAMAGE
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));

        handler().handle(baseRequest(ctx()));

        verify(strategyRegistry, never()).resolve(any(EffectType.class));
    }

    // ── early exit on game over ───────────────────────────────────────────────

    @Test
    void returns_result_early_when_game_finishes_after_strategy() {
        GameContext context = ctx();
        AttackEffect eff = effect("Tackle", "APPLY_POISONED");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));

        AttackEffectStrategy strategy = mock(AttackEffectStrategy.class);
        doReturn(strategy).when(strategyRegistry).resolve(any(EffectType.class));
        doReturn(null).when(strategyRegistry).buildContext(any(), any());
        doAnswer(inv -> {
            context.setFinished(true);
            return null;
        }).when(strategy).apply(any());

        AttackRequest req = baseRequest(context);
        var result = handler().handle(req);

        assertThat(result).isSameAs(req.getResult());
    }

    @Test
    void processes_multiple_effects_and_stops_on_first_game_over() {
        GameContext context = ctx();
        AttackEffect eff1 = effect("Tackle", "APPLY_POISONED");
        AttackEffect eff2 = effect("Tackle", "APPLY_BURNED");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff1, eff2));

        AttackEffectStrategy strategy1 = mock(AttackEffectStrategy.class);
        AttackEffectStrategy strategy2 = mock(AttackEffectStrategy.class);
        doReturn(strategy1, strategy2).when(strategyRegistry).resolve(any(EffectType.class));
        doReturn(null).when(strategyRegistry).buildContext(any(), any());
        doAnswer(inv -> { context.setFinished(true); return null; }).when(strategy1).apply(any());

        handler().handle(baseRequest(context));

        verify(strategy1).apply(any());
        verify(strategy2, never()).apply(any());
    }

    // ── chain ─────────────────────────────────────────────────────────────────

    @Test
    void proceeds_and_returns_result_when_no_effects() {
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of());

        AttackRequest req = baseRequest(ctx());
        var result = handler().handle(req);

        assertThat(result).isSameAs(req.getResult());
    }
}
