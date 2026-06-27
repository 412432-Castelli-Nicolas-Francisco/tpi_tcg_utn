package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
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
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApplyAttackerEffectsHandlerTest {

    @Mock private CardHandlerRegistry registry;
    @Mock private AttackEffectRepositoryPort effectRepository;
    @Mock private EffectStrategyRegistry strategyRegistry;

    private ApplyAttackerEffectsHandler handler() {
        return new ApplyAttackerEffectsHandler(registry, effectRepository, strategyRegistry);
    }

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id + "-card").maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctxWithBoard() {
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(pkmn("atk")).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("def")).build();
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();
    }

    private AttackEffect effect(String attackName, String effectType) {
        AttackEffect e = new AttackEffect();
        e.setAttackName(attackName);
        e.setEffectType(effectType);
        return e;
    }

    private AttackRequest baseRequest(GameContext ctx) {
        return AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .attackerPlayerId(1L).attackerCardId("xy1-1")
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(60).damageType(DamageType.FIXED).build())
            .context(ctx).currentDamage(60).bonusDamage(0).build();
    }

    // ── PRE_DAMAGE strategy execution ─────────────────────────────────────────

    @Test
    void applies_pre_damage_strategy_for_matching_attack_and_effect() {
        GameContext ctx = ctxWithBoard();
        AttackEffect eff = effect("Tackle", "IGNORE_WEAKNESS");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));

        AttackEffectStrategy strategy = mock(AttackEffectStrategy.class);
        doReturn(strategy).when(strategyRegistry).resolve(any(EffectType.class));
        doReturn(null).when(strategyRegistry).buildContext(any(), any());
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = baseRequest(ctx);
        handler().handle(req);

        verify(strategy).apply(any());
    }

    @Test
    void skips_effect_when_attack_name_does_not_match() {
        GameContext ctx = ctxWithBoard();
        AttackEffect eff = effect("OtherMove", "IGNORE_WEAKNESS");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = baseRequest(ctx);
        handler().handle(req);

        verify(strategyRegistry, never()).resolve(any(EffectType.class));
    }

    @Test
    void skips_effect_with_unknown_effect_type_string() {
        GameContext ctx = ctxWithBoard();
        AttackEffect eff = effect("Tackle", "NONEXISTENT_EFFECT");
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = baseRequest(ctx);
        handler().handle(req);

        verify(strategyRegistry, never()).resolve(any(EffectType.class));
    }

    @Test
    void skips_post_damage_effects_in_pre_damage_phase() {
        GameContext ctx = ctxWithBoard();
        AttackEffect eff = effect("Tackle", "APPLY_POISONED"); // POST_DAMAGE
        when(effectRepository.findByCardId("xy1-1")).thenReturn(List.of(eff));
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = baseRequest(ctx);
        handler().handle(req);

        verify(strategyRegistry, never()).resolve(any(EffectType.class));
    }

    @Test
    void skips_strategies_when_attack_is_null() {
        GameContext ctx = ctxWithBoard();
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .attackerPlayerId(1L).attackerCardId("xy1-1")
            .attack(null).context(ctx).build();

        handler().handle(req);

        verify(strategyRegistry, never()).resolve(any(EffectType.class));
    }

    // ── card handler hooks ────────────────────────────────────────────────────

    @Test
    void calls_on_before_weakness_calculation_on_all_card_handlers() {
        GameContext ctx = ctxWithBoard();
        when(effectRepository.findByCardId(any())).thenReturn(List.of());
        CardHandler cardHandler = mock(CardHandler.class);
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of(cardHandler));

        AttackRequest req = baseRequest(ctx);
        handler().handle(req);

        verify(cardHandler).onBeforeWeaknessCalculation(req, ctx);
    }

    @Test
    void uses_get_active_handlers_when_attacker_player_id_is_null() {
        GameContext ctx = ctxWithBoard();
        when(effectRepository.findByCardId(any())).thenReturn(List.of());
        when(registry.getActiveHandlers(any())).thenReturn(List.of());

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .attackerPlayerId(null).attackerCardId("xy1-1")
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(60).damageType(DamageType.FIXED).build())
            .context(ctx).currentDamage(60).build();

        handler().handle(req);

        verify(registry).getActiveHandlers(any());
        verify(registry, never()).getActiveHandlersOrdered(any(), any());
    }

    @Test
    void skips_card_handler_hooks_when_context_is_null() {
        when(effectRepository.findByCardId(any())).thenReturn(List.of());

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .attackerPlayerId(1L).attackerCardId("xy1-1")
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(60).damageType(DamageType.FIXED).build())
            .context(null).build();

        handler().handle(req);

        verify(registry, never()).getActiveHandlers(any());
        verify(registry, never()).getActiveHandlersOrdered(any(), any());
    }

    // ── updates currentDamage ─────────────────────────────────────────────────

    @Test
    void updates_current_damage_after_handlers() {
        GameContext ctx = ctxWithBoard();
        when(effectRepository.findByCardId(any())).thenReturn(List.of());
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .attackerPlayerId(1L).attackerCardId("xy1-1")
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(60).damageType(DamageType.PLUS).build())
            .context(ctx).bonusDamage(20).build();

        handler().handle(req);

        // PLUS type: baseDamage(60) + bonusDamage(20) = 80
        assertThat(req.getCurrentDamage()).isEqualTo(80);
    }

    // ── chain ─────────────────────────────────────────────────────────────────

    @Test
    void proceeds_and_returns_result() {
        GameContext ctx = ctxWithBoard();
        when(effectRepository.findByCardId(any())).thenReturn(List.of());
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        var result = handler().handle(baseRequest(ctx));

        assertThat(result).isNotNull();
    }
}
