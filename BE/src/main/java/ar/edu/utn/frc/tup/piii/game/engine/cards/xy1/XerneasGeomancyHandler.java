package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/** Implements Xerneas XY 96 / Geomancy (an effect-only attack). */
public class XerneasGeomancyHandler extends Xy1CardHandler {
    private static final String CARD_ID = "xy1-96";
    private static final String ATTACK = "Geomancy";
    private static final String APPLIED = "XERNEAS_GEOMANCY_APPLIED";

    @Override public String getCardId() { return CARD_ID; }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, ATTACK) || ctx == null || request.getExtra() == null
            || request.getExtra().putIfAbsent(APPLIED, Boolean.TRUE) != null) return;

        PlayerBoard board = findOwnerOfPokemon(ctx, request.getAttacker());
        if (board == null || board.getBench().size() < 2) {
            publishSkipped(ctx, request, "NOT_ENOUGH_BENCH");
            shuffle(board);
            return;
        }
        List<String> energies = board.getDeck().stream()
            .filter(id -> isBasicFairy(ctx.getEnergyProfileLookup().get(id)))
            .limit(2).toList();
        if (energies.isEmpty()) {
            publishSkipped(ctx, request, "NO_FAIRY_ENERGY");
            shuffle(board);
            return;
        }
        energies.forEach(board.getDeck()::remove);
        PendingDiscardEnergyAttach pending = PendingDiscardEnergyAttach.builder()
            .attackerInstanceId(request.getAttacker().getInstanceId())
            .attackerCardId(CARD_ID).attackName(ATTACK)
            .energyType("Fairy").selectionMode("FIXED")
            .energyCardIds(new ArrayList<>(energies)).count(energies.size())
            .sourceZone("DECK").distinctTargets(true).build();
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(request.getAttackerPlayerId());
        ctx.setPendingDiscardEnergyAttach(pending);
        List<String> targets = board.getBench().stream().map(InPlayPokemon::getInstanceId).toList();
        ctx.enqueueEvent(GameEvent.builder().eventType("ATTACH_ENERGY_TARGETS_REQUESTED")
            .gameId(ctx.getGameId()).payload(Map.of(
                "playerId", request.getAttackerPlayerId(), "attackerId", request.getAttacker().getInstanceId(),
                "attackName", ATTACK, "energyType", "Fairy", "count", energies.size(),
                "energyCardIds", energies, "availableInstanceIds", targets, "distinctTargets", true,
                "selectionMode", "FIXED"
            )).build());
    }

    private boolean isBasicFairy(EnergyProfile profile) {
        return profile != null && profile.kind() != null && "BASIC".equals(profile.kind().name())
            && profile.provides() != null && profile.provides().contains("Fairy");
    }

    private void shuffle(PlayerBoard board) { if (board != null) Collections.shuffle(board.getDeck()); }

    private void publishSkipped(GameContext ctx, AttackRequest request, String reason) {
        ctx.enqueueEvent(GameEvent.builder().eventType("GEOMANCY_SKIPPED").gameId(ctx.getGameId())
            .payload(Map.of("playerId", request.getAttackerPlayerId(), "attackName", ATTACK, "reason", reason)).build());
    }
}
