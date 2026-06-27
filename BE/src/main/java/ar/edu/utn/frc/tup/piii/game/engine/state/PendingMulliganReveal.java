package ar.edu.utn.frc.tup.piii.game.engine.state;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/**
 * Snapshot of one player's pending mulligan reveal. Stored in GameContext while
 * SETUP sub-phase is MULLIGAN_REVEAL_PENDING so that:
 *   - the timer can later resolve the reveal autonomously,
 *   - clients that reconnect mid-reveal can rebuild the modal with the original
 *     deadline (BE does not restart the timer on reconnection),
 *   - inbound MULLIGAN_ACK actions can be validated against revealId.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PendingMulliganReveal {
    private String revealId;
    private Long playerId;
    private int mulliganCount;
    @Builder.Default
    private List<String> handCards = new ArrayList<>();
    private long deadlineEpochMs;
    /** True once the opponent has ACK'd (or the timer fired). */
    private boolean acknowledged;
}
