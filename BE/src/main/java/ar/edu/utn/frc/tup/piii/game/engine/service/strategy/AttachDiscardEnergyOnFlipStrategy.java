package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * "Flip N coins. For each heads, attach a {Type} Energy card from your discard
 * pile to your Benched Pokémon in any way you like." (Lapras XY1 35 / Seafaring).
 *
 * Flow:
 *   1) Flip N coins, count heads, publish COIN_FLIP.
 *   2) If heads == 0 → publish ATTACH_FROM_DISCARD_NOOP { reason: NO_HEADS }.
 *   3) Filter the attacker's discard pile for matching basic Energy. If none →
 *      ATTACH_FROM_DISCARD_NOOP { reason: NO_ENERGY }.
 *   4) If the bench is empty → ATTACH_FROM_DISCARD_NOOP { reason: NO_BENCH }.
 *   5) Pop min(heads, availableEnergies) cards from the discard pile, stash them
 *      in a PendingDiscardEnergyAttach, pause the pipeline, publish
 *      ATTACH_ENERGY_TARGETS_REQUESTED. The AttackPhaseState resumes when the
 *      attacker sends SELECT_ATTACH_TARGETS with the bench instance IDs.
 *
 * Targets may repeat — "in any way you like" allows stacking multiple energies
 * on the same Benched Pokémon.
 */
public class AttachDiscardEnergyOnFlipStrategy implements AttackEffectStrategy {

    private static final String COIN_FLIP = "COIN_FLIP";
    private static final String ATTACH_FROM_DISCARD_NOOP = "ATTACH_FROM_DISCARD_NOOP";
    private static final String ATTACH_ENERGY_TARGETS_REQUESTED = "ATTACH_ENERGY_TARGETS_REQUESTED";

    @Override public EffectType type() { return EffectType.ATTACH_DISCARD_ENERGY_ON_FLIP; }

    @Override
    public void apply(EffectContext ctx) {
        GameContext game = ctx.game();
        PlayerBoard board = ctx.attackerBoard();
        InPlayPokemon attacker = ctx.attacker();
        if (game == null || board == null || attacker == null) return;

        int coins = ctx.params().path("coins").asInt(0);
        String energyType = ctx.params().path("energyType").asText("ANY");
        String attackName = ctx.request().getAttack() == null ? "" : ctx.request().getAttack().getName();
        if (coins <= 0) return;

        // 1) Flip.
        int heads = 0;
        List<String> results = new ArrayList<>(coins);
        for (int i = 0; i < coins; i++) {
            CoinResult r = ctx.randomizer().flipCoin();
            results.add(r.name());
            if (r == CoinResult.HEADS) heads++;
        }
        publishCoinFlip(game, ctx.attackerPlayerId(), attackName, results, heads, coins);

        // 2) No heads → silent no-op (just a notification).
        if (heads == 0) {
            publishNoop(game, ctx.attackerPlayerId(), attackName, energyType, "NO_HEADS", 0, 0);
            return;
        }

        // 3) Find matching energy cards in discard.
        List<String> matchingEnergyCardIds = findMatchingEnergies(board.getDiscardPile(),
            game.getEnergyProfileLookup(), energyType);
        if (matchingEnergyCardIds.isEmpty()) {
            publishNoop(game, ctx.attackerPlayerId(), attackName, energyType, "NO_ENERGY", heads, 0);
            return;
        }

        // 4) Bench must have at least one Pokémon to receive an attach.
        if (board.getBench() == null || board.getBench().isEmpty()) {
            publishNoop(game, ctx.attackerPlayerId(), attackName, energyType, "NO_BENCH", heads,
                matchingEnergyCardIds.size());
            return;
        }

        // 5) Pop min(heads, available) energies from the discard pile in order,
        // stash them on the context, and request bench targets.
        int effective = Math.min(heads, matchingEnergyCardIds.size());
        List<String> popped = new ArrayList<>(effective);
        for (int i = 0; i < effective; i++) {
            String cardId = matchingEnergyCardIds.get(i);
            // Remove the FIRST occurrence of that id from the discard pile
            // (matchingEnergyCardIds preserves discard order).
            board.getDiscardPile().remove(cardId);
            popped.add(cardId);
        }

        PendingDiscardEnergyAttach pending = PendingDiscardEnergyAttach.builder()
            .attackerInstanceId(safe(attacker.getInstanceId()))
            .attackerCardId(ctx.request().getAttackerCardId())
            .attackName(attackName)
            .energyCardIds(popped)
            .count(effective)
            .build();

        game.setAwaitingAttachSelection(true);
        game.setAwaitingAttachSelectionPlayerId(ctx.attackerPlayerId());
        game.setPendingDiscardEnergyAttach(pending);

        List<String> benchIds = new ArrayList<>();
        for (InPlayPokemon b : board.getBench()) {
            benchIds.add(safe(b.getInstanceId()));
        }

        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", ctx.attackerPlayerId());
        payload.put("attackerId", safe(attacker.getInstanceId()));
        payload.put("attackName", attackName);
        payload.put("energyType", energyType);
        payload.put("count", effective);
        payload.put("headsCount", heads);
        payload.put("energyCardIds", popped);
        payload.put("availableInstanceIds", benchIds);
        game.enqueueEvent(GameEvent.builder()
            .eventType(ATTACH_ENERGY_TARGETS_REQUESTED)
            .gameId(game.getGameId())
            .payload(payload)
            .build());
    }

    private List<String> findMatchingEnergies(List<String> discardPile,
                                              Map<String, EnergyProfile> profileLookup,
                                              String energyType) {
        List<String> matches = new ArrayList<>();
        if (discardPile == null || discardPile.isEmpty() || profileLookup == null) return matches;
        for (String cardId : discardPile) {
            EnergyProfile profile = profileLookup.get(cardId);
            if (profile == null) continue;
            // Only basic energies — the official text reads "a Water Energy card",
            // matching the basic Water Energy (not Rainbow/Double Colorless).
            if (profile.kind() == null || !"BASIC".equals(profile.kind().name())) continue;
            if ("ANY".equalsIgnoreCase(energyType)) {
                matches.add(cardId);
                continue;
            }
            if (profile.provides() != null && profile.provides().contains(energyType)) {
                matches.add(cardId);
            }
        }
        return matches;
    }

    private void publishCoinFlip(GameContext game, Long actorPlayerId, String attackName,
                                 List<String> results, int heads, int coins) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("context", "ATTACK_EFFECT");
        payload.put("reason", "ATTACH_DISCARD_ENERGY_ON_FLIP");
        payload.put("actorPlayerId", actorPlayerId);
        payload.put("attackName", attackName);
        payload.put("results", results);
        payload.put("headsCount", heads);
        payload.put("coins", coins);
        game.enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIP)
            .gameId(game.getGameId())
            .payload(payload)
            .build());
    }

    private void publishNoop(GameContext game, Long actorPlayerId, String attackName,
                             String energyType, String reason, int heads, int availableEnergies) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", actorPlayerId);
        payload.put("attackName", attackName);
        payload.put("energyType", energyType);
        payload.put("reason", reason);
        payload.put("headsCount", heads);
        payload.put("availableEnergies", availableEnergies);
        game.enqueueEvent(GameEvent.builder()
            .eventType(ATTACH_FROM_DISCARD_NOOP)
            .gameId(game.getGameId())
            .payload(payload)
            .build());
    }

    private String safe(String s) { return s == null ? "" : s; }
}
