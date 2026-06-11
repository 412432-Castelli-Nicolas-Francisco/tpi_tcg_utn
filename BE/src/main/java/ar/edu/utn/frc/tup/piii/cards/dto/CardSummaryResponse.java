package ar.edu.utn.frc.tup.piii.cards.dto;

import java.util.List;

/**
 * Lightweight projection of a card for grid/list views (collection, pokedex grid).
 * Omits heavy JSON columns (attacks, weaknesses, resistances, abilities, rules, legalities)
 * and other fields not needed for thumbnail rendering, drastically reducing payload size.
 *
 * For the full card detail use {@link CardResponse}.
 */
public record CardSummaryResponse(
        String id,
        String name,
        String supertype,
        List<String> subtypes,
        List<String> types,
        String rarity,
        String hp,
        String imageSmallUrl,
        String imageLargeUrl
) {
}
