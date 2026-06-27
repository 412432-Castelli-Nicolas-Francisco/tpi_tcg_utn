package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingSwitchRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Queues bench-switch decisions onto the GameContext so the AttackPhaseState
 * pauses the turn until the attacker (and, when {@code forceOpponentSwitch=true},
 * the defender) pick which benched Pokémon take the Active slot.
 *
 * <p>Official ordering (Rapid Spin): the attacker resolves their switch first,
 * THEN the opponent. We enqueue both at apply-time but only emit the prompt
 * for the head of the queue — the defender's prompt fires once the attacker
 * confirms (see AttackPhaseState.handleSelectSwitchTarget).</p>
 *
 * <p>Edge cases:
 * <ul>
 *   <li>Attacker's bench empty → skip attacker leg silently.</li>
 *   <li>Defender's bench empty → skip defender leg silently.</li>
 *   <li>Attacker KO'd by recoil before this strategy runs → its Active is null,
 *       so we skip the attacker leg.</li>
 *   <li>Defender KO'd by the damage before this strategy runs → its Active is null,
 *       so we skip the defender leg; the standard REPLACE_ACTIVE_AFTER_KO flow
 *       takes over.</li>
 * </ul></p>
 */
public class SwitchSelfWithBenchStrategy implements AttackEffectStrategy {

    private static final String SWITCH_REQUESTED = "SWITCH_REQUESTED";

    @Override public EffectType type() { return EffectType.SWITCH_SELF_WITH_BENCH; }

    @Override
    public void apply(EffectContext ctx) {
        GameContext game = ctx.game();
        if (game == null) return;

        PlayerBoard attackerBoard = ctx.attackerBoard();
        PlayerBoard defenderBoard = ctx.defenderBoard();
        boolean forceOpponentRequested = ctx.params().path("forceOpponentSwitch").asBoolean(false);

        String sourceCardId = ctx.request().getAttackerCardId();
        String sourceAttackName = ctx.request().getAttack() == null
            ? null
            : ctx.request().getAttack().getName();

        boolean skipSelf = ctx.params().path("skipSelf").asBoolean(false);
        boolean attackerCanSwitch = !skipSelf && canSwitch(attackerBoard);
        boolean defenderCanSwitch = forceOpponentRequested && canSwitch(defenderBoard);

        if (!attackerCanSwitch && !defenderCanSwitch) {
            return;
        }

        if (attackerCanSwitch) {
            game.getPendingSwitches().add(PendingSwitchRequest.builder()
                .playerId(ctx.attackerPlayerId())
                .reason("ATTACK")
                .sourceCardId(sourceCardId)
                .sourceAttackName(sourceAttackName)
                .build());
        }
        if (defenderCanSwitch) {
            game.getPendingSwitches().add(PendingSwitchRequest.builder()
                .playerId(defenderBoard.getUserId())
                .reason("FORCED_BY_OPPONENT")
                .sourceCardId(sourceCardId)
                .sourceAttackName(sourceAttackName)
                .build());
        }

        // Activate the pause flag and emit a prompt for the head of the queue.
        PendingSwitchRequest head = game.getPendingSwitches().peek();
        if (head == null) return;
        game.setAwaitingSwitchSelection(true);
        game.setAwaitingSwitchPlayerId(head.getPlayerId());
        emitPrompt(game, head, boardForPlayer(game, head.getPlayerId()));
    }

    private boolean canSwitch(PlayerBoard board) {
        if (board == null) return false;
        if (board.getActive() == null) return false;             // KO'd before this point
        if (board.getBench() == null) return false;
        // At least one bench Pokémon with HP > 0.
        for (InPlayPokemon b : board.getBench()) {
            if (b != null && b.getCurrentHp() > 0) return true;
        }
        return false;
    }

    private PlayerBoard boardForPlayer(GameContext game, Long playerId) {
        if (playerId == null) return null;
        return game.getPlayerBoard(playerId);
    }

    private void emitPrompt(GameContext game, PendingSwitchRequest req, PlayerBoard board) {
        List<String> available = new ArrayList<>();
        if (board != null && board.getBench() != null) {
            for (InPlayPokemon b : board.getBench()) {
                if (b != null && b.getCurrentHp() > 0 && b.getInstanceId() != null) {
                    available.add(b.getInstanceId());
                }
            }
        }
        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", req.getPlayerId());
        payload.put("reason", req.getReason());
        payload.put("sourceCardId", req.getSourceCardId());
        payload.put("sourceAttackName", req.getSourceAttackName());
        payload.put("availableInstanceIds", available);
        game.enqueueEvent(GameEvent.builder()
            .eventType(SWITCH_REQUESTED)
            .gameId(game.getGameId())
            .payload(payload)
            .build());
    }
}
