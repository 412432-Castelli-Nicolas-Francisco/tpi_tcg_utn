package ar.edu.utn.frc.tup.piii.game.dto;

/**
 * Inbound DTO for POST /api/games.
 *
 * @param deckId         id of the deck the human player will use
 * @param matchType      "PVE" (only supported value for now), "QUEUE", or "ROOM"
 * @param botDifficulty  required when matchType=PVE: "EASY" (only available for now)
 */
public record CreateGameRequest(
    Long deckId,
    String matchType,
    String botDifficulty
) {}
