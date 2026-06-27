package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageNarration;

import java.util.HashMap;
import java.util.Map;

/**
 * "This Pokémon does X damage to itself." Direct damage to attacker — does NOT
 * trigger Weakness/Resistance and is independent of the main damage step.
 */
public class RecoilDamageStrategy implements AttackEffectStrategy {
    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";

    @Override public EffectType type() { return EffectType.RECOIL_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        InPlayPokemon attacker = ctx.attacker();
        if (attacker == null) return;
        int amount = ctx.params().path("amount").asInt(0);
        if (amount <= 0) return;
        attacker.applyDamage(amount);
        if (ctx.game() != null) {
            Map<String, Object> payload = new HashMap<>();
            payload.put("attackerId", attacker.getInstanceId());
            payload.put("defenderId", attacker.getInstanceId());
            payload.put("baseDamage", 0);
            payload.put("bonusDamage", 0);
            payload.put("weaknessApplied", false);
            payload.put("resistanceApplied", false);
            payload.put("finalDamage", amount);
            payload.put("direct", true);
            payload.put("selfDamage", true);
            payload.put("selfDamageCause", "RECOIL");
            payload.put("damageSteps", DamageNarration.direct("RECOIL", amount,
                ctx.request().getAttackerCardId(), ctx.request().getAttack() == null ? "" : ctx.request().getAttack().getName()));
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(DAMAGE_DEALT)
                .gameId(ctx.game().getGameId())
                .payload(payload)
                .build());
        }
    }
}
