package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.Map;

/**
 * "Flip a coin. If tails, this attack does nothing."
 * Sets bonusDamage to a sentinel that zeroes the final damage in the existing
 * formula (currentDamage is reset to 0 and AttackResult.miss flag is raised).
 */
public class FlipTailsFailStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIPPED = "COIN_FLIPPED";

    @Override public EffectType type() { return EffectType.FLIP_TAILS_FAIL; }

    @Override
    public void apply(EffectContext ctx) {
        CoinResult result = ctx.randomizer().flipCoin();
        if (ctx.game() != null) {
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(COIN_FLIPPED)
                .gameId(ctx.game().getGameId())
                .payload(Map.of("reason", "FLIP_TAILS_FAIL", "result", result.name()))
                .build());
        }
        if (result == CoinResult.TAILS) {
            ctx.request().setBaseDamage(0);
            ctx.request().setBonusDamage(0);
            ctx.request().setCurrentDamage(0);
        }
    }
}
