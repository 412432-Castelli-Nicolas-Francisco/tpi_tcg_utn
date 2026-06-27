package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;

public class ApplyResistanceHandler extends AttackHandler {

    private final DamageCalculator damageCalculator;

    public ApplyResistanceHandler(DamageCalculator damageCalculator) {
        this.damageCalculator = damageCalculator;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        if (!request.isDirect() && !request.isTargetBenched() && !request.isIgnoreResistance()) {
            int before = request.getCurrentDamage();
            int after = damageCalculator.applyResistance(before, request.getAttacker(), request.getDefender());
            request.setCurrentDamage(after);
            request.getResult().setResistanceApplied(after != before);
            if (after != before && request.getExtra() != null) {
                request.getExtra().put("resistanceDamageReduced", Math.max(0, before - after));
            }
        }
        return proceed(request);
    }
}
