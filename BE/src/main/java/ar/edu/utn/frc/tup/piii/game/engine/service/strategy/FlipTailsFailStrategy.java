package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.HashMap;
import java.util.Map;

/**
 * "Flip a coin. If tails, this attack does nothing."
 * Sets bonusDamage to a sentinel that zeroes the final damage in the existing
 * formula (currentDamage is reset to 0 and AttackResult.miss flag is raised).
 */
public class FlipTailsFailStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIP = "COIN_FLIP";

    @Override public EffectType type() { return EffectType.FLIP_TAILS_FAIL; }

    @Override
    public void apply(EffectContext ctx) {
        CoinResult result = ctx.randomizer().flipCoin();
        if (ctx.game() != null) {
            Map<String, Object> payload = new HashMap<>();
            payload.put("context", "ATTACK_EFFECT");
            payload.put("reason", "FLIP_TAILS_FAIL");
            payload.put("actorPlayerId", ctx.attackerPlayerId());
            payload.put("attackName", ctx.request().getAttack() != null ? ctx.request().getAttack().getName() : null);
            payload.put("result", result.name());
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(COIN_FLIP)
                .gameId(ctx.game().getGameId())
                .payload(payload)
                .build());
        }
        if (result == CoinResult.TAILS) {
            int printedDamage = ctx.request().getBaseDamage() > 0
                ? ctx.request().getBaseDamage()
                : (ctx.request().getAttack() == null ? 0 : ctx.request().getAttack().getBaseDamage());
            ctx.request().getExtra().put("narrationBaseDamage", printedDamage);
            ctx.request().getExtra().put("narrationPrevented", Boolean.TRUE);
            ctx.request().getExtra().put("narrationSourceKey", "COIN_TAILS_FAIL");
            ctx.request().setBaseDamage(0);
            ctx.request().setBonusDamage(0);
            ctx.request().setCurrentDamage(0);
        }
    }
}
