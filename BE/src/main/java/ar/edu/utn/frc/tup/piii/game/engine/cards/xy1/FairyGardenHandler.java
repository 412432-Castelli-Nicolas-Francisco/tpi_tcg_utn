package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;

public class FairyGardenHandler extends Xy1CardHandler {

    @Override
    public String getCardId() {
        return "xy1-117";
    }

    @Override
    public void onBeforeRetreat(RetreatContext retreatCtx, GameContext ctx) {
        if (hasFairyEnergy(retreatCtx.getRetreating(), ctx)) {
            retreatCtx.overrideRetreatCost(0);
        }
    }
}
