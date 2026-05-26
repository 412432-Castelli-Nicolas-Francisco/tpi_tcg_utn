package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;

public class BurnEffectStrategy extends AbstractStatusEffectStrategy {

    public BurnEffectStrategy() {
        super("Burned", StatusCondition.BURNED);
    }
}
