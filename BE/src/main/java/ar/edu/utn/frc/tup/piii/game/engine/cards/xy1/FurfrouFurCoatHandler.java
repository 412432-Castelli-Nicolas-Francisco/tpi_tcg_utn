package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;

public class FurfrouFurCoatHandler extends Xy1CardHandler {

    @Override
    public String getCardId() {
        return "xy1-114";
    }

    @Override
    public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
        if (hasCard(request.getDefender(), getCardId())) {
            request.setCurrentDamage(Math.max(0, request.getCurrentDamage() - 20));
        }
    }
}
