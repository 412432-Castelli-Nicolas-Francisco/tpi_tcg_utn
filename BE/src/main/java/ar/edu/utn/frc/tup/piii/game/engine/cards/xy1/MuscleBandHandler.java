package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;

import java.util.Objects;

public class MuscleBandHandler extends Xy1CardHandler {

    private static final String APPLIED_KEY = "xy1-121:damage-applied";

    @Override
    public String getCardId() {
        return "xy1-121";
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (request == null
            || request.getAttacker() == null
            || request.getAttack() == null
            || request.getAttack().getDamageType() == DamageType.NONE
            || request.isTargetBenched()
            || !Objects.equals(getCardId(), request.getAttacker().getAttachedTool())
            || request.getExtra() == null
            || request.getExtra().putIfAbsent(APPLIED_KEY, Boolean.TRUE) != null) {
            return;
        }
        request.setFlatDamageModifier(request.getFlatDamageModifier() + 20);
    }
}
