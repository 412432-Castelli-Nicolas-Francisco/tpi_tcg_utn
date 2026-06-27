package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/**
 * Snapshot of an in-flight "search your deck for a {type} Pokémon" attack that
 * is paused waiting for the attacker to pick which deck card to take into hand
 * (Illumise Pheromotion: "Search your deck for a Grass Pokémon, reveal it, and
 * put it into your hand. Shuffle your deck afterward.").
 *
 * The strategy snapshots the eligible card IDs at pause time so the player only
 * picks one; the deck is reshuffled after the pick lands regardless of choice.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PendingDeckSearch {
    private String attackerInstanceId;
    private String attackerCardId;
    private String attackName;
    /** Restricts which cards in the deck are eligible (e.g. "Grass"). Null = any. */
    private String requiredType;
    /** Restricts supertype (e.g. "Pokémon"). Null = any. */
    private String requiredSupertype;
    /** Eligible card IDs at pause time (snapshot of deck filtered by type/supertype). */
    @Builder.Default
    private List<String> eligibleCardIds = new ArrayList<>();
    /** Whether the deck must be shuffled after the pick lands. */
    @Builder.Default
    private boolean shuffleAfter = true;
}
