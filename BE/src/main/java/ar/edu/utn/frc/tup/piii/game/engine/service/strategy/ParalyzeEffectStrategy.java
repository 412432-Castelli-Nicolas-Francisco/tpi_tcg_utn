package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;

public class ParalyzeEffectStrategy extends AbstractStatusEffectStrategy {

    public ParalyzeEffectStrategy() {
        super("Paralyzed", StatusCondition.PARALYZED);
    }
}
