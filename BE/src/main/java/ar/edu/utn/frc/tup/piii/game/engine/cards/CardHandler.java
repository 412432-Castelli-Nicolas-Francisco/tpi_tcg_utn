package ar.edu.utn.frc.tup.piii.game.engine.cards;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.ApplyStatusContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.DamageCalculationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlayItemContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlaySupporterContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;

public interface CardHandler {

    String getCardId();

    default void onBeforePlayItem(PlayItemContext itemCtx, GameContext ctx) {}

    default void onBeforePlaySupporter(PlaySupporterContext supporterCtx, GameContext ctx) {}

    default void onBeforeApplyStatus(ApplyStatusContext statusCtx, GameContext ctx) {}

    default void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {}

    default void onBeforeDamageApplied(DamageCalculationContext damageCtx, GameContext ctx) {}

    default void onBeforeUseAbility(UseAbilityContext abilityCtx, GameContext ctx) {}

    default void onBeforeRetreat(RetreatContext retreatCtx, GameContext ctx) {}

    default void onEndTurn(EndTurnContext endCtx, GameContext ctx) {}
}
