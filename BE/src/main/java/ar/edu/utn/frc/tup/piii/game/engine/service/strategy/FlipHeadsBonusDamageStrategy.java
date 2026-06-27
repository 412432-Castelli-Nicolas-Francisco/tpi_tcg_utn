package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.HashMap;
import java.util.Map;

public class FlipHeadsBonusDamageStrategy implements AttackEffectStrategy {
    private static final String COIN_FLIP = "COIN_FLIP";

    @Override public EffectType type() { return EffectType.FLIP_HEADS_BONUS_DAMAGE; }

    @Override
    public void apply(EffectContext ctx) {
        int bonus = ctx.params().path("bonus").asInt(0);
        CoinResult result = ctx.randomizer().flipCoin();
        publishCoin(ctx, result, bonus);
        if (result == CoinResult.HEADS) {
            AttackRequest req = ctx.request();
            req.setBonusDamage(req.getBonusDamage() + bonus);
            req.getExtra().put("narrationSourceKey", "COIN_HEADS_BONUS");
            req.getExtra().put("narrationCount", 1);
            req.getExtra().put("narrationUnitAmount", bonus);
        }
    }

    private void publishCoin(EffectContext ctx, CoinResult result, int bonus) {
        if (ctx.game() == null) return;
        Map<String, Object> payload = new HashMap<>();
        payload.put("context", "ATTACK_EFFECT");
        payload.put("reason", "FLIP_HEADS_BONUS_DAMAGE");
        payload.put("actorPlayerId", ctx.attackerPlayerId());
        payload.put("attackName", ctx.request().getAttack() != null ? ctx.request().getAttack().getName() : null);
        payload.put("result", result.name());
        payload.put("bonus", bonus);
        ctx.game().enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIP)
            .gameId(ctx.game().getGameId())
            .payload(payload)
            .build());
    }
}
