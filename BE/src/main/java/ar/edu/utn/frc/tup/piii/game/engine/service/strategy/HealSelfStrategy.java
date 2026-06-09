package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;

import java.util.HashSet;
import java.util.Map;

/**
 * "Heal X damage from this Pokémon" — reduces damage counters by amount.
 * Optionally clears all status conditions when removeStatus=true (e.g. Refresh).
 */
public class HealSelfStrategy implements AttackEffectStrategy {
    private static final String POKEMON_HEALED = "POKEMON_HEALED";

    @Override public EffectType type() { return EffectType.HEAL_SELF; }

    @Override
    public void apply(EffectContext ctx) {
        InPlayPokemon p = ctx.attacker();
        if (p == null) return;
        boolean healAll = ctx.params().path("all").asBoolean(false);
        int amount = healAll ? p.getDamage() : ctx.params().path("amount").asInt(0);
        int healed = Math.min(amount, p.getDamage());
        if (healed > 0) {
            p.setDamage(p.getDamage() - healed);
            p.setCurrentHp(p.getMaxHp() - p.getDamage());
        }
        if (ctx.params().path("removeStatus").asBoolean(false)) {
            p.setStatusConditions(new HashSet<>());
        }
        if (ctx.game() != null && healed > 0) {
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(POKEMON_HEALED)
                .gameId(ctx.game().getGameId())
                .payload(Map.of(
                    "pokemonInstanceId", p.getInstanceId(),
                    "amount", healed))
                .build());
        }
    }
}
