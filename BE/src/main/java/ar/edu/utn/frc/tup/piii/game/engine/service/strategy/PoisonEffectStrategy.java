package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;

public class PoisonEffectStrategy extends AbstractStatusEffectStrategy {

    public PoisonEffectStrategy() {
        super("Poisoned", StatusCondition.POISONED);
    }
}
