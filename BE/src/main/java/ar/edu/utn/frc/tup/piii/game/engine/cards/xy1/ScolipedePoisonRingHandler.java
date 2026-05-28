package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class ScolipedePoisonRingHandler extends Xy1CardHandler {

    private static final String EFFECT = "SCOLIPEDE_POISON_RING";
    private static final String CLEAR = "CLEAR_SCOLIPEDE_POISON_RING";

    @Override
    public String getCardId() {
        return "xy1-53";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Poison Ring")) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOpponentTurnMarker(ctx, owner, request.getDefender(), EFFECT, CLEAR);
    }

    @Override
    public void onBeforeRetreat(RetreatContext retreatCtx, GameContext ctx) {
        if (retreatCtx.getRetreating().getMarker().hasMarker(EFFECT, getCardId())) {
            throw new GameActionBlockedException("Poison Ring: this Pokemon cannot retreat this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOpponentTurnMarkerFromEndingBoard(endCtx, ctx, EFFECT, CLEAR);
    }
}
