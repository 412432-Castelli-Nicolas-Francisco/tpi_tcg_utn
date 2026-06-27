package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

/**
 * "X damage times the number of your Benched Pokémon." (Raichu Circle Circuit, etc.)
 * The attack's damageType is TIMES with baseDamage=perBenched. The pre-damage
 * formula multiplies base * bonusDamage, so we set bonusDamage to the bench count.
 */
public class DamagePerOwnBenchStrategy implements AttackEffectStrategy {

    @Override public EffectType type() { return EffectType.DAMAGE_PER_OWN_BENCH; }

    @Override
    public void apply(EffectContext ctx) {
        PlayerBoard board = ctx.attackerBoard();
        if (board == null) return;
        int benchCount = board.getBench() == null ? 0 : board.getBench().size();
        ctx.request().setBonusDamage(benchCount);
        ctx.request().getExtra().put("narrationSourceKey", "BENCH_MULTIPLIER");
        ctx.request().getExtra().put("narrationCount", benchCount);
        ctx.request().getExtra().put("narrationUnitAmount", ctx.request().getBaseDamage());
    }
}
