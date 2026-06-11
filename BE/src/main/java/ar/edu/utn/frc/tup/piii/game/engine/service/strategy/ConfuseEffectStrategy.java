package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;

public class ConfuseEffectStrategy extends AbstractStatusEffectStrategy {

    public ConfuseEffectStrategy() {
        super(EffectType.APPLY_CONFUSED, StatusCondition.CONFUSED);
    }
}
