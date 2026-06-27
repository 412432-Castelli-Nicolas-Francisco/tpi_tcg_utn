package ar.edu.utn.frc.tup.piii.game.engine.state;

/**
 * Sub-phase inside the SETUP game state. Used to coordinate the async mulligan
 * reveal ceremony without splitting SETUP into multiple top-level states.
 *
 * <p>Flow when mulligan is needed:
 * INITIAL_DRAW → AWAITING_CLIENT_READY → MULLIGAN_REVEAL_PENDING → (repeat or) PLACEMENT
 *
 * <p>Flow when no mulligan is needed:
 * INITIAL_DRAW → PLACEMENT
 */
public enum SetupSubPhase {
    INITIAL_DRAW,
    /** Both players must send CLIENT_READY before MULLIGAN_REVEAL is emitted. */
    AWAITING_CLIENT_READY,
    MULLIGAN_REVEAL_PENDING,
    PLACEMENT
}
