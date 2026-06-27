package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Counts heads from N coin flips (or until tails). Sets bonusDamage to
 * either heads*perHeads (PLUS damage cards) or heads count (TIMES damage cards).
 * Detection is by attack.damageType — if TIMES, bonusDamage IS the count;
 * if PLUS or FIXED, bonusDamage = heads * perHeads.
 */
public class FlipCoinsTimesDamageStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIP = "COIN_FLIP";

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
        publishFlips(ctx, results, heads, coins, perHeads, untilTails);

        // Pre-damage formula uses bonusDamage. For TIMES attacks the bonus IS the multiplier.
        // For PLUS / FIXED attacks the bonus is the heads*perHeads bonus.
        boolean isTimes = ctx.request().getAttack() != null
            && ctx.request().getAttack().getDamageType() != null
            && ctx.request().getAttack().getDamageType().name().equals("TIMES");
        ctx.request().setBonusDamage(isTimes ? heads : heads * perHeads);
        ctx.request().getExtra().put("narrationSourceKey", "COIN_HEADS_DAMAGE");
        ctx.request().getExtra().put("narrationCount", heads);
        ctx.request().getExtra().put("narrationUnitAmount", perHeads);
    }

    private void publishFlips(EffectContext ctx, List<String> results, int heads,
                              int coins, int perHeads, boolean untilTails) {
        if (ctx.game() == null) return;
        Map<String, Object> payload = new HashMap<>();
        payload.put("context", "ATTACK_EFFECT");
        payload.put("reason", "FLIP_COINS_TIMES_DAMAGE");
        payload.put("actorPlayerId", ctx.attackerPlayerId());
        payload.put("attackName", ctx.request().getAttack() != null ? ctx.request().getAttack().getName() : null);
        payload.put("results", results);
        payload.put("headsCount", heads);
        payload.put("coins", coins);
        payload.put("perHeads", perHeads);
        payload.put("untilTails", untilTails);
        ctx.game().enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIP)
            .gameId(ctx.game().getGameId())
            .payload(payload)
            .build());
    }
}
