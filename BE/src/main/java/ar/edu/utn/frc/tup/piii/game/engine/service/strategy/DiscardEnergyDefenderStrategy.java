package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class DiscardEnergyDefenderStrategy implements AttackEffectStrategy {
    private static final String ENERGY_DISCARDED = "ENERGY_DISCARDED";
    private static final String COIN_FLIP = "COIN_FLIP";

    @Override public EffectType type() { return EffectType.DISCARD_ENERGY_DEFENDER; }

    @Override
    public void apply(EffectContext ctx) {
        if (ctx.params().path("requireFlip").asBoolean(false)) {
            CoinResult r = ctx.randomizer().flipCoin();
            if (ctx.game() != null) {
                java.util.HashMap<String, Object> payload = new java.util.HashMap<>();
                payload.put("context", "ATTACK_EFFECT");
                payload.put("reason", "DISCARD_ENERGY_DEFENDER");
                payload.put("actorPlayerId", ctx.attackerPlayerId());
                payload.put("attackName", ctx.request().getAttack() != null ? ctx.request().getAttack().getName() : null);
                payload.put("result", r.name());
                ctx.game().enqueueEvent(GameEvent.builder()
                    .eventType(COIN_FLIP)
                    .gameId(ctx.game().getGameId())
                    .payload(payload)
                    .build());
            }
            if (r != CoinResult.HEADS) return;
        }
        InPlayPokemon defender = ctx.defender();
        PlayerBoard defBoard = ctx.defenderBoard();
        if (defender == null || defBoard == null) return;
        List<String> attached = defender.getAttachedEnergies();
        if (attached == null || attached.isEmpty()) return;

        int toDiscard = Math.min(ctx.params().path("count").asInt(1), attached.size());
        if (toDiscard <= 0) return;
        List<String> discarded = new ArrayList<>(toDiscard);
        for (int i = 0; i < toDiscard; i++) {
            String e = attached.remove(0);
            defBoard.getDiscardPile().add(e);
            discarded.add(e);
        }
        if (ctx.game() != null) {
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(ENERGY_DISCARDED)
                .gameId(ctx.game().getGameId())
                .payload(Map.of(
                    "playerId", defBoard.getUserId(),
                    "pokemonInstanceId", defender.getInstanceId(),
                    "cardIds", discarded))
                .build());
        }
    }
}
