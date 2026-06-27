package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class WigglytuffHocusPinkusHandler extends Xy1CardHandler {

    private static final String EFFECT = "WIGGLYTUFF_HOCUS_PINKUS";
    private static final String CLEAR = "CLEAR_WIGGLYTUFF_HOCUS_PINKUS";

    @Override
    public String getCardId() {
        return "xy1-89";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Hocus Pinkus")) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOpponentTurnMarker(ctx, owner, request.getDefender(), EFFECT, CLEAR);
    }

    @Override
    public void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {
        if (attackCtx.getPlayer().getActive() != null
            && attackCtx.getPlayer().getActive().getMarker().hasMarker(EFFECT, getCardId())) {
            throw new GameActionBlockedException("Hocus Pinkus: this Pokemon cannot attack this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOpponentTurnMarkerFromEndingBoard(endCtx, ctx, EFFECT, CLEAR);
    }
}
