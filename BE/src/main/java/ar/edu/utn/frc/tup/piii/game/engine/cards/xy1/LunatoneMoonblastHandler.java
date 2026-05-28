package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

public class LunatoneMoonblastHandler extends Xy1CardHandler {

    private static final String EFFECT = "LUNATONE_MOONBLAST";
    private static final String CLEAR = "CLEAR_LUNATONE_MOONBLAST";

    @Override
    public String getCardId() {
        return "xy1-63";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Moonblast")) {
            return;
        }
        PlayerBoard attackerOwner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOpponentTurnMarker(ctx, attackerOwner, request.getDefender(), EFFECT, CLEAR);
    }

    @Override
    public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
        if (request.getAttacker() != null && request.getAttacker().getMarker().hasMarker(EFFECT, getCardId())) {
            request.setCurrentDamage(Math.max(0, request.getCurrentDamage() - 20));
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOpponentTurnMarkerFromEndingBoard(endCtx, ctx, EFFECT, CLEAR);
    }
}
