package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/**
 * Snapshot of an in-flight "attach Energy from discard to bench" attack that is
 * paused waiting for the attacker to choose which Benched Pokémon receive each
 * Energy card (Seafaring-style: "Flip N coins. For each heads, attach a Water
 * Energy card from your discard pile to your Benched Pokémon in any way you
 * like.").
 *
 * The strategy has already flipped the coins and pre-selected which discard
 * cards will be moved (FIFO from the discard pile). The player only needs to
 * pick which bench instance gets each attach — repetitions are allowed because
 * the official text says "in any way you like".
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PendingDiscardEnergyAttach {
    private String attackerInstanceId;
    private String attackerCardId;
    private String attackName;
    @Builder.Default
    private String energyType = "ANY";
    @Builder.Default
    private String selectionMode = "COIN_FLIP";
    private int headsCount;
    /** Card IDs popped from the discard pile in the order they will be attached. */
    @Builder.Default
    private List<String> energyCardIds = new ArrayList<>();
    /** Number of attaches the player must distribute (equals energyCardIds.size()). */
    private int count;
    /** Origin of the reserved cards; used to roll back malformed selections safely. */
    @Builder.Default
    private String sourceZone = "DISCARD";
    /** Some effects (Geomancy) require a different Benched Pokemon for each Energy. */
    private boolean distinctTargets;
}
