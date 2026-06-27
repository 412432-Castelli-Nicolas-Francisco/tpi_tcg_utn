package ar.edu.utn.frc.tup.piii.cards.dto;

import java.util.List;

/**
 * Aggregated payload for the Collection screen — combines the three reads
 * (full catalog summary, the user's owned items, and collection stats) into
 * a single round-trip to eliminate auth/TLS overhead per request.
 */
public record CollectionViewResponse(
        List<CardSummaryResponse> cards,
        List<CollectionItemResponse> owned,
        CollectionStatsResponse stats
) {
}
