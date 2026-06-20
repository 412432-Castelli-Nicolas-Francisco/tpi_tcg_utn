package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * "Search your deck for a {type} {supertype}, reveal it, and put it into your
 * hand. Shuffle your deck afterward." — Illumise Pheromotion (xy1-9).
 *
 * Flow:
 *   1) Snapshot eligible card IDs from the attacker's deck (filtered by
 *      supertype + type from params).
 *   2) If none → emit DECK_SEARCH_NOOP { reason: NO_ELIGIBLE } and proceed.
 *   3) Stash the snapshot in a PendingDeckSearch, set the pause flag and
 *      publish DECK_SEARCH_REQUESTED. AttackPhaseState resumes when the
 *      attacker sends SELECT_DECK_SEARCH_TARGET with the chosen card id.
 *
 * The deck is reshuffled by the resume handler, not here.
 */
public class SearchDeckPokemonStrategy implements AttackEffectStrategy {

    private static final String DECK_SEARCH_REQUESTED = "DECK_SEARCH_REQUESTED";
    private static final String DECK_SEARCH_NOOP = "DECK_SEARCH_NOOP";

    @Override public EffectType type() { return EffectType.SEARCH_DECK_POKEMON; }

    @Override
    public void apply(EffectContext ctx) {
        GameContext game = ctx.game();
        PlayerBoard board = ctx.attackerBoard();
        InPlayPokemon attacker = ctx.attacker();
        if (game == null || board == null || attacker == null) return;

        String requiredType = ctx.params().path("type").asText(null);
        String requiredSupertype = ctx.params().path("supertype").asText("Pokémon");
        boolean shuffleAfter = ctx.params().path("shuffleAfter").asBoolean(true);
        String attackName = ctx.request().getAttack() == null
            ? "" : ctx.request().getAttack().getName();

        List<String> eligible = filterDeck(board.getDeck(), game.getCardLookup(),
            requiredSupertype, requiredType);
        if (eligible.isEmpty()) {
            Map<String, Object> noopPayload = new HashMap<>();
            noopPayload.put("playerId", ctx.attackerPlayerId());
            noopPayload.put("attackName", attackName);
            noopPayload.put("reason", "NO_ELIGIBLE");
            noopPayload.put("requiredType", requiredType);
            noopPayload.put("requiredSupertype", requiredSupertype);
            game.enqueueEvent(GameEvent.builder()
                .eventType(DECK_SEARCH_NOOP)
                .gameId(game.getGameId())
                .payload(noopPayload)
                .build());
            // Even without a pick the official text says "Shuffle your deck
            // afterward" — the search action itself counts, so shuffle now.
            if (shuffleAfter && board.getDeck() != null) {
                Collections.shuffle(board.getDeck());
            }
            return;
        }

        PendingDeckSearch pending = PendingDeckSearch.builder()
            .attackerInstanceId(safe(attacker.getInstanceId()))
            .attackerCardId(ctx.request().getAttackerCardId())
            .attackName(attackName)
            .requiredType(requiredType)
            .requiredSupertype(requiredSupertype)
            .eligibleCardIds(new ArrayList<>(eligible))
            .shuffleAfter(shuffleAfter)
            .build();

        game.setAwaitingDeckSearchSelection(true);
        game.setAwaitingDeckSearchPlayerId(ctx.attackerPlayerId());
        game.setPendingDeckSearch(pending);

        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", ctx.attackerPlayerId());
        payload.put("attackerId", safe(attacker.getInstanceId()));
        payload.put("attackName", attackName);
        payload.put("requiredType", requiredType);
        payload.put("requiredSupertype", requiredSupertype);
        payload.put("eligibleCardIds", new ArrayList<>(eligible));
        // The deck snapshot is sensitive (private to the attacker); only the
        // owner should see it. The event publisher already routes events with
        // privateTargetUserId; mark accordingly.
        game.enqueueEvent(GameEvent.builder()
            .eventType(DECK_SEARCH_REQUESTED)
            .gameId(game.getGameId())
            .payload(payload)
            .privateEvent(true)
            .privateTargetUserId(ctx.attackerPlayerId())
            .build());
    }

    private List<String> filterDeck(List<String> deck, Map<String, Card> lookup,
                                    String requiredSupertype, String requiredType) {
        List<String> matches = new ArrayList<>();
        if (deck == null || deck.isEmpty() || lookup == null) return matches;
        for (String cardId : deck) {
            Card card = lookup.get(cardId);
            if (card == null) continue;
            if (requiredSupertype != null
                && !requiredSupertype.equalsIgnoreCase(card.getSupertype())) {
                continue;
            }
            if (requiredType != null && !requiredType.isBlank()) {
                if (card.getTypes() == null || !card.getTypes().contains(requiredType)) {
                    continue;
                }
            }
            matches.add(cardId);
        }
        return matches;
    }

    private String safe(String s) { return s == null ? "" : s; }
}
