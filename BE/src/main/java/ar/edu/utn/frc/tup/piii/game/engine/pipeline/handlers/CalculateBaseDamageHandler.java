package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;

public class CalculateBaseDamageHandler extends AttackHandler {

    private final DamageCalculator damageCalculator;

    public CalculateBaseDamageHandler(DamageCalculator damageCalculator) {
        this.damageCalculator = damageCalculator;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        int baseDamage = request.getAttack() == null ? 0 : request.getAttack().getBaseDamage();
        request.setBaseDamage(baseDamage);
        request.setCurrentDamage(damageCalculator.calculateDamageBeforeModifiers(request.getAttack(), request.getBonusDamage()));
        request.getResult().setBaseDamage(baseDamage);
        request.getResult().setBonusDamage(request.getBonusDamage());
        return proceed(request);
    }
}
