package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.HashMap;
import java.util.Map;

/**
 * Emits SWITCH_REQUESTED events so the game state can prompt the affected player
 * to choose a bench replacement. The actual swap is performed by the state
 * machine when the choice arrives — strategies are stateless and don't pause
 * the pipeline. forceOpponentSwitch=true emits an additional event for the
 * defending side (Rapid Spin / Knock Back).
 */
public class SwitchSelfWithBenchStrategy implements AttackEffectStrategy {
    private static final String SWITCH_REQUESTED = "SWITCH_REQUESTED";

    @Override public EffectType type() { return EffectType.SWITCH_SELF_WITH_BENCH; }

    @Override
    public void apply(EffectContext ctx) {
        if (ctx.game() == null) return;
        PlayerBoard attackerBoard = ctx.attackerBoard();
        if (attackerBoard != null && attackerBoard.getBench() != null && !attackerBoard.getBench().isEmpty()) {
            Map<String, Object> payload = new HashMap<>();
            payload.put("playerId", ctx.attackerPlayerId());
            payload.put("source", "ATTACK");
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(SWITCH_REQUESTED)
                .gameId(ctx.game().getGameId())
                .payload(payload).build());
        }
        if (ctx.params().path("forceOpponentSwitch").asBoolean(false)) {
            PlayerBoard defBoard = ctx.defenderBoard();
            if (defBoard != null && defBoard.getBench() != null && !defBoard.getBench().isEmpty()) {
                Map<String, Object> payload = new HashMap<>();
                payload.put("playerId", defBoard.getUserId());
                payload.put("source", "FORCED_BY_OPPONENT");
                ctx.game().enqueueEvent(GameEvent.builder()
                    .eventType(SWITCH_REQUESTED)
                    .gameId(ctx.game().getGameId())
                    .payload(payload).build());
            }
        }
    }
}
