package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

/**
 * Strategy that executes a single attack_effects row during AttackPipeline.
 *
 * Implementations are POJOs (no Spring annotations). Registered by EffectType
 * in EffectStrategyRegistry. The engine never invokes a strategy directly —
 * it goes through the registry, which guarantees every EffectType has exactly
 * one strategy.
 */
public interface AttackEffectStrategy {

    EffectType type();

    void apply(EffectContext ctx);
}
