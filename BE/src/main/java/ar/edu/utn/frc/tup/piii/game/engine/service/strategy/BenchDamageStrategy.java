package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

/**
 * Placeholder strategy: BENCH_DAMAGE rows are dispatched by the dedicated
 * BenchDamageHandler pipeline step (which already runs against the defender's
 * full bench with optional Weakness/Resistance modifiers). Keeping a registered
 * strategy here lets the EffectStrategyRegistry assert exhaustiveness without
 * splitting the bench-damage logic across two places.
 *
 * If BenchDamageHandler is ever removed, replace this body with an inline
 * implementation that iterates defenderBoard().getBench() and applies damage.
 */
public class BenchDamageStrategy implements AttackEffectStrategy {

    @Override public EffectType type() { return EffectType.BENCH_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        // handled by BenchDamageHandler in the pipeline
    }
}
