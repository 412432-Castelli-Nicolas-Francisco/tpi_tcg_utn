package ar.edu.utn.frc.tup.piii.cards.dto;

/**
 * API response DTO for a single non-playable collectible card.
 *
 * <p>These cards are catalog-only: they are never part of the playable card
 * catalog, the user collection, nor deck building. They are surfaced solely
 * through the dedicated "Collectible cards" section.
 *
 * @param id       collectible card ID
 * @param name     display name
 * @param imageUrl image URL (served from FE public assets)
 */
public record CollectibleCardResponse(
        Long id,
        String name,
        String imageUrl
) {
}
