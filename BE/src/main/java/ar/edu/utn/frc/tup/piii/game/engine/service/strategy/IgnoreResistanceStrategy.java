package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

public class IgnoreResistanceStrategy implements AttackEffectStrategy {
    @Override public EffectType type() { return EffectType.IGNORE_RESISTANCE; }
    @Override public void apply(EffectContext ctx) {
        ctx.request().setIgnoreResistance(true);
    }
}
