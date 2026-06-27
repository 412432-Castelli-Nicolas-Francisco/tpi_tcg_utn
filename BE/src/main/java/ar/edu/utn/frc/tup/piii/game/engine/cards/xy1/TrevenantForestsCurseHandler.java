package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlayItemContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class TrevenantForestsCurseHandler extends Xy1CardHandler {

    @Override
    public String getCardId() {
        return "xy1-55";
    }

    @Override
    public void onBeforePlayItem(PlayItemContext itemCtx, GameContext ctx) {
        PlayerBoard owner = findOwnerOfCard(ctx, getCardId());
        if (owner == null || !isActive(owner, getCardId()) || owner == itemCtx.getPlayer()) {
            return;
        }
        throw new GameActionBlockedException("Forest's Curse: opponent cannot play Item cards.");
    }
}
