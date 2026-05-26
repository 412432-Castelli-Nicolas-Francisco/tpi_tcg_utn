package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

public class BisharpMetalWallopHandler extends Xy1CardHandler {

    private static final String EFFECT = "BISHARP_METAL_WALLOP_PLUS_40";
    private static final String CLEAR_ONE = "CLEAR_BISHARP_METAL_WALLOP_1";
    private static final String CLEAR_TWO = "CLEAR_BISHARP_METAL_WALLOP_2";

    @Override
    public String getCardId() {
        return "xy1-82";
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (isThisAttack(request, "Metal Wallop")
            && request.getAttacker().getMarker().hasMarker(EFFECT, getCardId())) {
            request.setCurrentDamage(request.getCurrentDamage() + 40);
            request.setBaseDamage(request.getBaseDamage() + 40);
            request.getResult().setBonusDamage(request.getResult().getBonusDamage() + 40);
        }
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Metal Wallop")) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOwnTurnMarker(owner, request.getAttacker(), EFFECT, CLEAR_ONE, CLEAR_TWO);
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOwnTurnMarker(endCtx, ctx, EFFECT, CLEAR_ONE, CLEAR_TWO);
    }
}
