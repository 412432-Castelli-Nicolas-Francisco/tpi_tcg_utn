package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CollectibleCardResponse;

import java.util.List;

/**
 * Read access to the catalog of non-playable collectible cards.
 *
 * <p>Collectible cards are intentionally kept out of the playable card catalog,
 * the user collection, and deck building. This service is the only path to view
 * them, backing the dedicated "Collectible cards" section.
 */
public interface CollectibleCardService {

    /**
     * Returns all active (non soft-deleted) collectible cards, ordered by name.
     *
     * @return list of collectible cards, empty if none exist
     */
    List<CollectibleCardResponse> getCatalog();
}
