package ar.edu.utn.frc.tup.piii.cards.dto;

/**
 * API response DTO for a single item in the user's card collection.
 *
 * @param card       full card details
 * @param quantity   number of copies owned by the user
 * @param obtainedAt ISO-8601 timestamp of when the card was first obtained
 */
public record CollectionItemResponse(
        CardResponse card,
        int quantity,
        String obtainedAt
) {
}
