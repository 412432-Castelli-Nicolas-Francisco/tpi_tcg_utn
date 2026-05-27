package ar.edu.utn.frc.tup.piii.game.dto;

/**
 * Response of POST /api/games — minimal payload; details are fetched via GET /api/games/{id}/state.
 */
public record CreateGameResponse(
    Long gameId,
    String status
) {}
