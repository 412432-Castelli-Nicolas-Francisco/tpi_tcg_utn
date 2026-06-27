package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageNarration;

import java.util.HashMap;
import java.util.Map;

public class FlipTailsSelfDamageStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIP = "COIN_FLIP";
    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";

    @Override public EffectType type() { return EffectType.FLIP_TAILS_SELF_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        CoinResult result = ctx.randomizer().flipCoin();
        int amount = ctx.params().path("amount").asInt(0);
        if (ctx.game() != null) {
            Map<String, Object> payload = new HashMap<>();
            payload.put("context", "ATTACK_EFFECT");
            payload.put("reason", "FLIP_TAILS_SELF_DAMAGE");
            payload.put("actorPlayerId", ctx.attackerPlayerId());
            payload.put("attackName", ctx.request().getAttack() != null ? ctx.request().getAttack().getName() : null);
            payload.put("result", result.name());
            payload.put("selfDamage", amount);
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(COIN_FLIP)
                .gameId(ctx.game().getGameId())
                .payload(payload)
                .build());
        }
        if (result != CoinResult.TAILS) return;
        InPlayPokemon attacker = ctx.attacker();
        if (attacker == null) return;
        if (amount <= 0) return;
        attacker.applyDamage(amount);
        if (ctx.game() != null) {
            Map<String, Object> dmgPayload = new HashMap<>();
            dmgPayload.put("attackerId", attacker.getInstanceId());
            dmgPayload.put("defenderId", attacker.getInstanceId());
            dmgPayload.put("baseDamage", 0);
            dmgPayload.put("bonusDamage", 0);
            dmgPayload.put("weaknessApplied", false);
            dmgPayload.put("resistanceApplied", false);
            dmgPayload.put("finalDamage", amount);
            dmgPayload.put("direct", true);
            dmgPayload.put("selfDamage", true);
            dmgPayload.put("selfDamageCause", "FLIP_TAILS_SELF_DAMAGE");
            dmgPayload.put("damageSteps", DamageNarration.direct("FLIP_TAILS_SELF_DAMAGE", amount,
                ctx.request().getAttackerCardId(), ctx.request().getAttack() == null ? "" : ctx.request().getAttack().getName()));
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(DAMAGE_DEALT)
                .gameId(ctx.game().getGameId())
                .payload(dmgPayload)
                .build());
        }
    }
}
