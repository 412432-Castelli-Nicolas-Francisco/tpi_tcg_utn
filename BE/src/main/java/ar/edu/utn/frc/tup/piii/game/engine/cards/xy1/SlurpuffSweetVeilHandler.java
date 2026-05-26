package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.ApplyStatusContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

public class SlurpuffSweetVeilHandler extends Xy1CardHandler {

    @Override
    public String getCardId() {
        return "xy1-95";
    }

    @Override
    public void onBeforeApplyStatus(ApplyStatusContext statusCtx, GameContext ctx) {
        PlayerBoard owner = findOwnerOfCard(ctx, getCardId());
        if (owner == null || !owner.getAllPokemonInPlay().contains(statusCtx.getTarget())) {
            return;
        }
        if (hasFairyEnergy(statusCtx.getTarget(), ctx)) {
            statusCtx.block("Sweet Veil", getCardId());
        }
    }
}
