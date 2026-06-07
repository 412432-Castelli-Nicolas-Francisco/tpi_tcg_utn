package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;

import java.util.Map;

public class FlipTailsSelfDamageStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIPPED = "COIN_FLIPPED";
    private static final String RECOIL_APPLIED = "RECOIL_APPLIED";

    @Override public EffectType type() { return EffectType.FLIP_TAILS_SELF_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        CoinResult result = ctx.randomizer().flipCoin();
        if (ctx.game() != null) {
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(COIN_FLIPPED)
                .gameId(ctx.game().getGameId())
                .payload(Map.of("reason", "FLIP_TAILS_SELF_DAMAGE", "result", result.name()))
                .build());
        }
        if (result != CoinResult.TAILS) return;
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
                    "amount", amount,
                    "cause", "FLIP_TAILS_SELF_DAMAGE"))
                .build());
        }
    }
}
