package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;

public class ApplyWeaknessHandler extends AttackHandler {

    private final DamageCalculator damageCalculator;

    public ApplyWeaknessHandler(DamageCalculator damageCalculator) {
        this.damageCalculator = damageCalculator;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        if (!request.isDirect() && !request.isTargetBenched() && !request.isIgnoreWeakness()) {
            int before = request.getCurrentDamage();
            int after = damageCalculator.applyWeakness(before, request.getAttacker(), request.getDefender());
            request.setCurrentDamage(after);
            request.getResult().setWeaknessApplied(after != before);
            if (after != before && request.getExtra() != null) {
                request.getExtra().put("weaknessDamageAdded", Math.max(0, after - before));
            }
        }
        return proceed(request);
    }
}
