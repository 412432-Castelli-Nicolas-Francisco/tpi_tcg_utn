package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;

import java.util.Objects;

public class HardCharmHandler extends Xy1CardHandler {

    private static final String APPLIED_KEY = "xy1-119:damage-applied";

    @Override
    public String getCardId() {
        return "xy1-119";
    }

    @Override
    public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
        if (request == null
            || request.getDefender() == null
            || request.getAttack() == null
            || request.getAttack().getDamageType() == DamageType.NONE
            || request.isTargetBenched()
            || !Objects.equals(getCardId(), request.getDefender().getAttachedTool())
            || request.getExtra() == null
            || request.getExtra().putIfAbsent(APPLIED_KEY, Boolean.TRUE) != null) {
            return;
        }
        request.setCurrentDamage(Math.max(0, request.getCurrentDamage() - 20));
    }
}
