package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.Map;

public class FlipHeadsBonusDamageStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIPPED = "COIN_FLIPPED";

    @Override public EffectType type() { return EffectType.FLIP_HEADS_BONUS_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        int bonus = ctx.params().path("bonus").asInt(0);
        CoinResult result = ctx.randomizer().flipCoin();
        publishCoin(ctx, result);
        if (result == CoinResult.HEADS) {
            AttackRequest req = ctx.request();
            req.setBonusDamage(req.getBonusDamage() + bonus);
        }
    }

    private void publishCoin(EffectContext ctx, CoinResult result) {
        if (ctx.game() == null) return;
        ctx.game().enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIPPED)
            .gameId(ctx.game().getGameId())
            .payload(Map.of(
                "reason", "FLIP_HEADS_BONUS_DAMAGE",
                "result", result.name()))
            .build());
    }
}
