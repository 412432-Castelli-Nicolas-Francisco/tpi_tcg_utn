package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;

public class SleepEffectStrategy extends AbstractStatusEffectStrategy {

    public SleepEffectStrategy() {
        super("Asleep", StatusCondition.ASLEEP);
    }
}
