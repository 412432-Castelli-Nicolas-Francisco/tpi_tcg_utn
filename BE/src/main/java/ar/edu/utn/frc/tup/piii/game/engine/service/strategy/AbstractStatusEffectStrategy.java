package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;

/**
 * Shared base for the 5 status-applying strategies. Each concrete subclass binds
 * an EffectType (APPLY_*) to its corresponding StatusCondition. The status is
 * applied to the defender via StatusEffectManager — Slurpuff's Sweet Veil
 * (handler-based ability) can still intercept and block the application.
 */
abstract class AbstractStatusEffectStrategy implements AttackEffectStrategy {

    private final EffectType type;
    private final StatusCondition condition;

    AbstractStatusEffectStrategy(EffectType type, StatusCondition condition) {
        this.type = type;
        this.condition = condition;
    }

    @Override
    public final EffectType type() {
        return type;
    }

    @Override
    public final void apply(EffectContext ctx) {
        if (ctx.defender() == null || ctx.statusManager() == null) {
            return;
        }
        ctx.statusManager().applyStatus(ctx.defender(), condition, ctx.game());
    }
}
