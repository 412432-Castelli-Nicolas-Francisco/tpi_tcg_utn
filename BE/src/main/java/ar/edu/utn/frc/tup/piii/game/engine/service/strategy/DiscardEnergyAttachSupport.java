package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Shared reservation and target-selection flow for Energy recovered from the discard pile. */
final class DiscardEnergyAttachSupport {

    static final String FIXED = "FIXED";
    static final String COIN_FLIP = "COIN_FLIP";

    private DiscardEnergyAttachSupport() {
    }

    static void reserveAndRequest(EffectContext ctx, int requestedCount, String energyType,
                                  String selectionMode, int headsCount) {
        GameContext game = ctx.game();
        PlayerBoard board = ctx.attackerBoard();
        InPlayPokemon attacker = ctx.attacker();
        if (game == null || board == null || attacker == null || requestedCount <= 0) return;

        String attackName = ctx.request().getAttack() == null ? "" : ctx.request().getAttack().getName();
        List<String> matching = findMatchingBasicEnergies(
            board.getDiscardPile(), game.getEnergyProfileLookup(), energyType);
        if (matching.isEmpty()) {
            publishNoop(game, ctx.attackerPlayerId(), attackName, energyType, selectionMode,
                "NO_ENERGY", headsCount, 0);
            return;
        }
        if (board.getBench() == null || board.getBench().isEmpty()) {
            publishNoop(game, ctx.attackerPlayerId(), attackName, energyType, selectionMode,
                "NO_BENCH", headsCount, matching.size());
            return;
        }

        int effective = Math.min(requestedCount, matching.size());
        List<String> reserved = new ArrayList<>(effective);
        for (int i = 0; i < effective; i++) {
            String cardId = matching.get(i);
            board.getDiscardPile().remove(cardId);
            reserved.add(cardId);
        }

        game.setAwaitingAttachSelection(true);
        game.setAwaitingAttachSelectionPlayerId(ctx.attackerPlayerId());
        game.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackerInstanceId(safe(attacker.getInstanceId()))
            .attackerCardId(ctx.request().getAttackerCardId())
            .attackName(attackName)
            .energyType(energyType)
            .selectionMode(selectionMode)
            .headsCount(headsCount)
            .energyCardIds(reserved)
            .count(effective)
            .build());

        List<String> benchIds = board.getBench().stream()
            .map(InPlayPokemon::getInstanceId)
            .map(DiscardEnergyAttachSupport::safe)
            .toList();
        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", ctx.attackerPlayerId());
        payload.put("attackerId", safe(attacker.getInstanceId()));
        payload.put("attackName", attackName);
        payload.put("energyType", energyType);
        payload.put("count", effective);
        payload.put("headsCount", headsCount);
        payload.put("selectionMode", selectionMode);
        payload.put("energyCardIds", reserved);
        payload.put("availableInstanceIds", benchIds);
        game.enqueueEvent(GameEvent.builder()
            .eventType("ATTACH_ENERGY_TARGETS_REQUESTED")
            .gameId(game.getGameId())
            .payload(payload)
            .build());
    }

    static void publishNoop(GameContext game, Long playerId, String attackName, String energyType,
                            String selectionMode, String reason, int headsCount,
                            int availableEnergies) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", playerId);
        payload.put("attackName", attackName);
        payload.put("energyType", energyType);
        payload.put("selectionMode", selectionMode);
        payload.put("reason", reason);
        payload.put("headsCount", headsCount);
        payload.put("availableEnergies", availableEnergies);
        game.enqueueEvent(GameEvent.builder()
            .eventType("ATTACH_FROM_DISCARD_NOOP")
            .gameId(game.getGameId())
            .payload(payload)
            .build());
    }

    private static List<String> findMatchingBasicEnergies(List<String> discardPile,
                                                           Map<String, EnergyProfile> profiles,
                                                           String energyType) {
        List<String> matches = new ArrayList<>();
        if (discardPile == null || discardPile.isEmpty() || profiles == null) return matches;
        for (String cardId : discardPile) {
            EnergyProfile profile = profiles.get(cardId);
            if (profile == null || profile.kind() == null || !"BASIC".equals(profile.kind().name())) continue;
            if ("ANY".equalsIgnoreCase(energyType)
                || profile.provides() != null && profile.provides().contains(energyType)) {
                matches.add(cardId);
            }
        }
        return matches;
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }
}
