package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class YveltalDarknessBladeHandler extends Xy1CardHandler {

    private static final String EFFECT = "YVELTAL_CANNOT_ATTACK";
    private static final String CLEAR_ONE = "CLEAR_YVELTAL_CANNOT_ATTACK_1";
    private static final String CLEAR_TWO = "CLEAR_YVELTAL_CANNOT_ATTACK_2";

    @Override
    public String getCardId() {
        return "xy1-78";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Darkness Blade") || flipCoin(ctx, "Darkness Blade") != CoinResult.TAILS) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOwnTurnMarker(owner, request.getAttacker(), EFFECT, CLEAR_ONE, CLEAR_TWO);
    }

    @Override
    public void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {
        if (attackCtx.getPlayer().getActive() != null
            && attackCtx.getPlayer().getActive().getMarker().hasMarker(EFFECT, getCardId())) {
            throw new GameActionBlockedException("Darkness Blade: this Pokemon cannot attack this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOwnTurnMarker(endCtx, ctx, EFFECT, CLEAR_ONE, CLEAR_TWO);
    }
}
