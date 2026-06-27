package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Flips N coins and, for every heads, recovers one matching Basic Energy from
 * the discard pile to the Bench (Lapras XY1 35 / Seafaring).
 */
public class AttachDiscardEnergyOnFlipStrategy implements AttackEffectStrategy {

    @Override
    public EffectType type() {
        return EffectType.ATTACH_DISCARD_ENERGY_ON_FLIP;
    }

    @Override
    public void apply(EffectContext ctx) {
        GameContext game = ctx.game();
        if (game == null || ctx.attackerBoard() == null || ctx.attacker() == null) return;

        int coins = ctx.params().path("coins").asInt(0);
        String energyType = ctx.params().path("energyType").asText("ANY");
        String attackName = ctx.request().getAttack() == null ? "" : ctx.request().getAttack().getName();
        if (coins <= 0) return;

        int heads = 0;
        List<String> results = new ArrayList<>(coins);
        for (int i = 0; i < coins; i++) {
            CoinResult result = ctx.randomizer().flipCoin();
            results.add(result.name());
            if (result == CoinResult.HEADS) heads++;
        }
        publishCoinFlip(game, ctx.attackerPlayerId(), attackName, results, heads, coins);

        if (heads == 0) {
            DiscardEnergyAttachSupport.publishNoop(game, ctx.attackerPlayerId(), attackName,
                energyType, DiscardEnergyAttachSupport.COIN_FLIP, "NO_HEADS", 0, 0);
            return;
        }

        DiscardEnergyAttachSupport.reserveAndRequest(ctx, heads, energyType,
            DiscardEnergyAttachSupport.COIN_FLIP, heads);
    }

    private void publishCoinFlip(GameContext game, Long playerId, String attackName,
                                 List<String> results, int heads, int coins) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("context", "ATTACK_EFFECT");
        payload.put("reason", "ATTACH_DISCARD_ENERGY_ON_FLIP");
        payload.put("actorPlayerId", playerId);
        payload.put("attackName", attackName);
        payload.put("results", results);
        payload.put("headsCount", heads);
        payload.put("coins", coins);
        game.enqueueEvent(GameEvent.builder()
            .eventType("COIN_FLIP")
            .gameId(game.getGameId())
            .payload(payload)
            .build());
    }
}
