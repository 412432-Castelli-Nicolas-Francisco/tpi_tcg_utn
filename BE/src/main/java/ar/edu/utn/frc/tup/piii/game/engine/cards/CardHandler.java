package ar.edu.utn.frc.tup.piii.game.engine.cards;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.ApplyStatusContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.KnockOutContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlayItemContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlaySupporterContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;

public interface CardHandler {

    String getCardId();

    default void onBeforePlayItem(PlayItemContext itemCtx, GameContext ctx) {}

    default void onBeforePlaySupporter(PlaySupporterContext supporterCtx, GameContext ctx) {}

    default void onBeforeApplyStatus(ApplyStatusContext statusCtx, GameContext ctx) {}

    default void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {}

    default void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {}

    default void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {}

    default void onAfterDamageApplied(AttackRequest request, GameContext ctx) {}

    default void onBeforeUseAbility(UseAbilityContext abilityCtx, GameContext ctx) {}

    default void onBeforeRetreat(RetreatContext retreatCtx, GameContext ctx) {}

    default void onEndTurn(EndTurnContext endCtx, GameContext ctx) {}

    default void onKnockedOut(KnockOutContext knockOutCtx, GameContext ctx) {}
}
