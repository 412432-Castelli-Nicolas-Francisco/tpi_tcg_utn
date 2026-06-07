package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

public class IgnoreDefenderEffectsStrategy implements AttackEffectStrategy {
    @Override public EffectType type() { return EffectType.IGNORE_DEFENDER_EFFECTS; }
    @Override public void apply(EffectContext ctx) {
        ctx.request().setIgnoreDefenderEffects(true);
    }
}
