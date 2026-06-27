package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;

public class ChesnaughtSpikyShieldHandler extends Xy1CardHandler {

    @Override
    public String getCardId() {
        return "xy1-14";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!hasCard(request.getDefender(), getCardId())
            || request.getResult().getFinalDamage() <= 0
            || request.getAttacker() == null) {
            return;
        }
        request.getAttacker().applyDamage(30);
        request.markDamaged(request.getAttacker());
    }
}
