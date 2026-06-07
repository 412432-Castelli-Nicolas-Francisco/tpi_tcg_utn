package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Counts heads from N coin flips (or until tails). Sets bonusDamage to
 * either heads*perHeads (PLUS damage cards) or heads count (TIMES damage cards).
 * Detection is by attack.damageType — if TIMES, bonusDamage IS the count;
 * if PLUS or FIXED, bonusDamage = heads * perHeads.
 */
public class FlipCoinsTimesDamageStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIPPED = "COIN_FLIPPED";

    @Override public EffectType type() { return EffectType.FLIP_COINS_TIMES_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        int coins = ctx.params().path("coins").asInt(0);
        int perHeads = ctx.params().path("perHeads").asInt(0);
        boolean untilTails = ctx.params().path("untilTails").asBoolean(false);

        int heads = 0;
        List<String> results = new ArrayList<>();
        if (untilTails) {
            while (true) {
                CoinResult r = ctx.randomizer().flipCoin();
                results.add(r.name());
                if (r == CoinResult.HEADS) heads++; else break;
            }
        } else {
            for (int i = 0; i < coins; i++) {
                CoinResult r = ctx.randomizer().flipCoin();
                results.add(r.name());
                if (r == CoinResult.HEADS) heads++;
            }
        }
        publishFlips(ctx, results);

        // Pre-damage formula uses bonusDamage. For TIMES attacks the bonus IS the multiplier.
        // For PLUS / FIXED attacks the bonus is the heads*perHeads bonus.
        boolean isTimes = ctx.request().getAttack() != null
            && ctx.request().getAttack().getDamageType() != null
            && ctx.request().getAttack().getDamageType().name().equals("TIMES");
        ctx.request().setBonusDamage(isTimes ? heads : heads * perHeads);
    }

    private void publishFlips(EffectContext ctx, List<String> results) {
        if (ctx.game() == null) return;
        ctx.game().enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIPPED)
            .gameId(ctx.game().getGameId())
            .payload(Map.of("reason", "FLIP_COINS_TIMES_DAMAGE", "results", results))
            .build());
    }
}
