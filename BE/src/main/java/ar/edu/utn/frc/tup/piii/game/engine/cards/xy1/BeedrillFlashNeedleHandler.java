package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

public class BeedrillFlashNeedleHandler extends Xy1CardHandler {

    private static final String EFFECT = "BEEDRILL_FLASH_NEEDLE";
    private static final String CLEAR = "CLEAR_BEEDRILL_FLASH_NEEDLE";

    @Override
    public String getCardId() {
        return "xy1-5";
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Flash Needle")) {
            return;
        }
        int heads = 0;
        for (int i = 0; i < 3; i++) {
            if (flipCoin(ctx, "Flash Needle") == CoinResult.HEADS) {
                heads++;
            }
        }
        request.setBonusDamage(heads);
        if (heads == 3) {
            PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
            addNextOpponentTurnMarker(ctx, owner, request.getAttacker(), EFFECT, CLEAR);
        }
    }

    @Override
    public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
        if (request.getDefender() != null && request.getDefender().getMarker().hasMarker(EFFECT, getCardId())) {
            request.setCurrentDamage(0);
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOpponentTurnMarker(endCtx, ctx, EFFECT, CLEAR);
    }
}
