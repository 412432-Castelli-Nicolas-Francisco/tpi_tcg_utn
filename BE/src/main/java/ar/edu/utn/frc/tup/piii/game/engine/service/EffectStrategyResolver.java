package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.AttackEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.BurnEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.ConfuseEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.NoEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.ParalyzeEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.PoisonEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.SleepEffectStrategy;

import java.util.List;

public class EffectStrategyResolver {

    private final List<AttackEffectStrategy> strategies;
    private final AttackEffectStrategy fallback;

    public EffectStrategyResolver() {
        this(List.of(
            new PoisonEffectStrategy(),
            new BurnEffectStrategy(),
            new SleepEffectStrategy(),
            new ParalyzeEffectStrategy(),
            new ConfuseEffectStrategy()
        ), new NoEffectStrategy());
    }

    public EffectStrategyResolver(List<AttackEffectStrategy> strategies, AttackEffectStrategy fallback) {
        this.strategies = List.copyOf(strategies);
        this.fallback = fallback;
    }

    public AttackEffectStrategy resolve(String effectText) {
        return strategies.stream()
            .filter(strategy -> strategy.matches(effectText))
            .findFirst()
            .orElse(fallback);
    }
}
