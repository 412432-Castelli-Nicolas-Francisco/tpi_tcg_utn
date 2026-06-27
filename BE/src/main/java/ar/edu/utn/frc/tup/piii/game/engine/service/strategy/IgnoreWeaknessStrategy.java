package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

public class IgnoreWeaknessStrategy implements AttackEffectStrategy {
    @Override public EffectType type() { return EffectType.IGNORE_WEAKNESS; }
    @Override public void apply(EffectContext ctx) {
        ctx.request().setIgnoreWeakness(true);
    }
}
