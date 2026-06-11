package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;

/**
 * Step 2 in AttackPipeline — records the attack's printed base damage.
 *
 * Note: {@code currentDamage} set here is provisional (bonusDamage is still 0,
 * since PRE_DAMAGE strategies run later in {@link ApplyAttackerEffectsHandler}).
 * That handler recomputes and overwrites {@code currentDamage} via
 * {@link AttackRequest#damageBeforeWeaknessAndResistance()} once bonusDamage is
 * final — this step delegates to the same canonical formula so the provisional
 * value stays consistent in the meantime.
 */
public class CalculateBaseDamageHandler extends AttackHandler {

    @Override
    public AttackResult handle(AttackRequest request) {
        int baseDamage = request.getAttack() == null ? 0 : request.getAttack().getBaseDamage();
        request.setBaseDamage(baseDamage);
        request.setCurrentDamage(request.damageBeforeWeaknessAndResistance());
        request.getResult().setBaseDamage(baseDamage);
        request.getResult().setBonusDamage(request.getBonusDamage());
        return proceed(request);
    }
}
