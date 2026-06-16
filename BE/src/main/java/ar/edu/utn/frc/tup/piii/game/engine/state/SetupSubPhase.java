package ar.edu.utn.frc.tup.piii.game.engine.state;

/**
 * Sub-phase inside the SETUP game state. Used to coordinate the async mulligan
 * reveal ceremony (BE publishes MULLIGAN_REVEAL, suspends, waits for client
 * ACK or 10s timeout, then redraws) without splitting SETUP into multiple
 * top-level states.
 */
public enum SetupSubPhase {
    INITIAL_DRAW,
    MULLIGAN_REVEAL_PENDING,
    PLACEMENT
}
