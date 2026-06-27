package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class YveltalYCycloneHandler extends Xy1CardHandler {

    private static final String ATTACK = "Y Cyclone";
    private static final String APPLIED_KEY = "YVELTAL_Y_CYCLONE_APPLIED";
    private static final String ENERGY_MOVE_REQUESTED = "ENERGY_MOVE_REQUESTED";
    private static final String ENERGY_MOVED = "ENERGY_MOVED";
    private static final String ENERGY_MOVE_SKIPPED = "ENERGY_MOVE_SKIPPED";

    private final String cardId;

    public YveltalYCycloneHandler(String cardId) {
        this.cardId = cardId;
    }

    @Override
    public String getCardId() {
        return cardId;
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, ATTACK)
            || request.getExtra() == null
            || request.getExtra().putIfAbsent(APPLIED_KEY, Boolean.TRUE) != null
            || ctx == null) {
            return;
        }

        InPlayPokemon attacker = request.getAttacker();
        PlayerBoard owner = findOwnerOfPokemon(ctx, attacker);
        List<Integer> energyIndices = availableEnergyIndices(attacker);
        List<String> targetIds = availableTargetIds(owner);
        if (energyIndices.isEmpty() || targetIds.isEmpty()) {
            publishSkipped(ctx, request, energyIndices.isEmpty() ? "NO_ENERGY" : "NO_BENCH");
            return;
        }

        if (energyIndices.size() == 1 && targetIds.size() == 1) {
            moveEnergy(ctx, request.getAttackerPlayerId(), attacker, owner,
                energyIndices.get(0), targetIds.get(0), ATTACK);
            return;
        }

        PendingEnergyMove pending = PendingEnergyMove.builder()
            .attackerInstanceId(safe(attacker.getInstanceId()))
            .attackerCardId(request.getAttackerCardId())
            .defenderInstanceId(request.getDefender() == null ? "" : safe(request.getDefender().getInstanceId()))
            .attackName(ATTACK)
            .availableEnergyIndices(energyIndices)
            .availableTargetInstanceIds(targetIds)
            .build();
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(request.getAttackerPlayerId());
        ctx.setPendingEnergyMove(pending);

        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", request.getAttackerPlayerId());
        payload.put("attackerId", safe(attacker.getInstanceId()));
        payload.put("attackName", ATTACK);
        payload.put("availableEnergyIndices", energyIndices);
        payload.put("availableEnergyCardIds", energyIndices.stream()
            .map(index -> attacker.getAttachedEnergies().get(index))
            .toList());
        payload.put("availableTargetInstanceIds", targetIds);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ENERGY_MOVE_REQUESTED)
            .gameId(ctx.getGameId())
            .payload(payload)
            .build());
    }

    public static String moveEnergy(
        GameContext ctx,
        Long playerId,
        InPlayPokemon attacker,
        PlayerBoard owner,
        int energyIndex,
        String targetInstanceId,
        String attackName
    ) {
        String energyCardId = attacker.getAttachedEnergies().remove(energyIndex);
        InPlayPokemon target = owner.getBench().stream()
            .filter(pokemon -> targetInstanceId.equals(pokemon.getInstanceId()))
            .findFirst()
            .orElseThrow();
        target.getAttachedEnergies().add(energyCardId);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ENERGY_MOVED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", playerId,
                "attackName", attackName,
                "fromInstanceId", safe(attacker.getInstanceId()),
                "toInstanceId", safe(target.getInstanceId()),
                "energyCardId", energyCardId
            ))
            .build());
        return energyCardId;
    }

    private List<Integer> availableEnergyIndices(InPlayPokemon attacker) {
        List<Integer> indices = new ArrayList<>();
        if (attacker == null || attacker.getAttachedEnergies() == null) {
            return indices;
        }
        for (int i = 0; i < attacker.getAttachedEnergies().size(); i++) {
            indices.add(i);
        }
        return indices;
    }

    private List<String> availableTargetIds(PlayerBoard owner) {
        if (owner == null || owner.getBench() == null) {
            return List.of();
        }
        return owner.getBench().stream()
            .filter(pokemon -> pokemon != null && pokemon.getCurrentHp() > 0)
            .map(InPlayPokemon::getInstanceId)
            .filter(id -> id != null && !id.isBlank())
            .toList();
    }

    private void publishSkipped(GameContext ctx, AttackRequest request, String reason) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ENERGY_MOVE_SKIPPED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", request.getAttackerPlayerId(),
                "attackName", ATTACK,
                "reason", reason
            ))
            .build());
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }
}
