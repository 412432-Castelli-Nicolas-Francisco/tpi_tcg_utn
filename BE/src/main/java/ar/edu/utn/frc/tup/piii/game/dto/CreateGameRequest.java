package ar.edu.utn.frc.tup.piii.game.dto;

/**
 * Inbound DTO for POST /api/games.
 *
 * @param deckId         id of the deck the requesting player will use
 * @param matchType      "PVE", "QUEUE", or "ROOM"
 * @param botDifficulty  required when matchType=PVE: "EASY" (only available for now)
 * @param player2Id      required when matchType=ROOM: second human player's user id
 * @param player2DeckId  required when matchType=ROOM: second human player's deck id
 * @param roomCode       required when matchType=ROOM: the 6-char room code
 * @param language       optional UI language for PVE bot chat: "es" (default) or "en"
 */
public record CreateGameRequest(
    Long deckId,
    String matchType,
    String botDifficulty,
    Long player2Id,
    Long player2DeckId,
    String roomCode,
    String language
) {}
