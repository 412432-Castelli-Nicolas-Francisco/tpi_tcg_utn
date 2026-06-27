package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class ZoroarkCornerHandler extends Xy1CardHandler {

    private static final String EFFECT = "ZOROARK_CORNER";
    private static final String CLEAR = "CLEAR_ZOROARK_CORNER";

    @Override
    public String getCardId() {
        return "xy1-73";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Corner")) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOpponentTurnMarker(ctx, owner, request.getDefender(), EFFECT, CLEAR);
    }

    @Override
    public void onBeforeRetreat(RetreatContext retreatCtx, GameContext ctx) {
        if (retreatCtx.getRetreating().getMarker().hasMarker(EFFECT, getCardId())) {
            throw new GameActionBlockedException("Corner: this Pokemon cannot retreat this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOpponentTurnMarkerFromEndingBoard(endCtx, ctx, EFFECT, CLEAR);
    }
}
