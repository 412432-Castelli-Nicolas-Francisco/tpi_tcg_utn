package ar.edu.utn.frc.tup.piii.cards.dto;

import java.util.List;

/**
 * API response DTO for collection statistics — matches FE contract in collection.models.ts.
 */
public record CollectionStatsResponse(
        int totalUniqueCards,
        int totalCardsInSet,
        double completionPercentage,
        int totalCardsWithQuantity,
        List<RarityDist> rarityDistribution,
        List<TypeDist> typeDistribution,
        List<CollectionItemResponse> recentlyObtained
) {
    public record RarityDist(String rarity, int count, double percentage) {}
    public record TypeDist(String supertype, int count, double percentage) {}
}
