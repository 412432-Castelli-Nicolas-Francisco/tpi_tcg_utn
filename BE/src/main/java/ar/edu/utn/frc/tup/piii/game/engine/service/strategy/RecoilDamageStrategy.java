package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;

import java.util.Map;

/**
 * "This Pokémon does X damage to itself." Direct damage to attacker — does NOT
 * trigger Weakness/Resistance and is independent of the main damage step.
 */
public class RecoilDamageStrategy implements AttackEffectStrategy {
    private static final String RECOIL_APPLIED = "RECOIL_APPLIED";

    @Override public EffectType type() { return EffectType.RECOIL_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        InPlayPokemon attacker = ctx.attacker();
        if (attacker == null) return;
        int amount = ctx.params().path("amount").asInt(0);
        if (amount <= 0) return;
        attacker.applyDamage(amount);
        if (ctx.game() != null) {
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(RECOIL_APPLIED)
                .gameId(ctx.game().getGameId())
                .payload(Map.of(
                    "pokemonInstanceId", attacker.getInstanceId(),
                    "amount", amount))
                .build());
        }
    }
}
