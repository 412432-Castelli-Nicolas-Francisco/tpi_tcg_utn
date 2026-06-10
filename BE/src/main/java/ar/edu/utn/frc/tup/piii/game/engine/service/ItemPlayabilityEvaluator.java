package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Stateless evaluator that determines which Item cards in a player's hand
 * cannot be played because they would have no effect — per TCG rule:
 * "You can't play a Trainer card that has no effect."
 *
 * Called during STATE_SYNC construction so the FE can disable unplayable
 * cards before the user even attempts to play them.
 */
public final class ItemPlayabilityEvaluator {

    private ItemPlayabilityEvaluator() {}

    /**
     * Returns the set of card IDs in {@code hand} that are Item trainers
     * with no valid play given the current board state.
     */
    public static Set<String> unplayableIds(
            PlayerBoard pb,
            Map<String, Card> cardLookup) {

        Set<String> result = new HashSet<>();
        for (String cardId : pb.getHand()) {
            Card card = cardLookup.get(cardId);
            if (card == null) continue;
            if (!isItem(card)) continue;
            if (!hasEffect(pb, card)) result.add(cardId);
        }
        return result;
    }

    private static boolean hasEffect(PlayerBoard pb, Card card) {
        String name = card.getName();
        if (name == null) return true;
        return switch (name.toLowerCase(java.util.Locale.ROOT)) {
            case "potion"       -> anyMatch(pb, p -> p.getDamage() > 0);
            case "super potion" -> anyMatch(pb, p -> p.getDamage() > 0
                                                      && !p.getAttachedEnergies().isEmpty());
            default             -> true;
        };
    }

    private static boolean anyMatch(PlayerBoard pb,
                                    java.util.function.Predicate<InPlayPokemon> pred) {
        return streamAll(pb).anyMatch(pred);
    }

    private static Stream<InPlayPokemon> streamAll(PlayerBoard pb) {
        Stream<InPlayPokemon> active = pb.getActive() != null
            ? Stream.of(pb.getActive()) : Stream.empty();
        return Stream.concat(active, pb.getBench().stream());
    }

    private static boolean isItem(Card card) {
        if (!"Trainer".equalsIgnoreCase(card.getSupertype())) return false;
        var subs = card.getSubtypes();
        return subs != null && subs.stream()
            .anyMatch(s -> "Item".equalsIgnoreCase(s));
    }
}
