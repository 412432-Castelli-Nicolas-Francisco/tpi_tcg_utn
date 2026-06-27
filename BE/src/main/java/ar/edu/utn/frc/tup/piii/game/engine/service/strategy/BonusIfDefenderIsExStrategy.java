package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

public class BonusIfDefenderIsExStrategy implements AttackEffectStrategy {

    @Override public EffectType type() { return EffectType.BONUS_IF_DEFENDER_IS_EX; }

    @Override
    public void apply(EffectContext ctx) {
        if (ctx.defender() == null || !ctx.defender().isEx()) return;
        int bonus = ctx.params().path("bonus").asInt(0);
        ctx.request().setBonusDamage(ctx.request().getBonusDamage() + bonus);
        ctx.request().getExtra().put("narrationSourceKey", "DEFENDER_EX_BONUS");
    }
}
