package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class MalamarMentalPanicHandler extends Xy1CardHandler {

    private static final String EFFECT = "MALAMAR_MENTAL_PANIC";
    private static final String CLEAR = "CLEAR_MALAMAR_MENTAL_PANIC";

    @Override
    public String getCardId() {
        return "xy1-77";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Mental Panic")) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOpponentTurnMarker(ctx, owner, request.getDefender(), EFFECT, CLEAR);
    }

    @Override
    public void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {
        if (attackCtx.getPlayer().getActive() == null
            || !attackCtx.getPlayer().getActive().getMarker().hasMarker(EFFECT, getCardId())) {
            return;
        }
        if (flipCoin(ctx, "Mental Panic") == CoinResult.TAILS) {
            throw new GameActionBlockedException("Mental Panic: this attack does nothing.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOpponentTurnMarkerFromEndingBoard(endCtx, ctx, EFFECT, CLEAR);
    }
}
