package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CardSummaryResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

/**
 * Service interface for card catalog operations.
 */
public interface CardService {

    /**
     * Returns a paginated list of cards matching the given optional filters.
     *
     * @param name      partial name filter (case-insensitive), or null
     * @param supertype exact supertype filter (e.g. "Pokémon"), or null
     * @param rarity    exact rarity filter, or null
     * @param type      energy type that must be in the card's types array, or null
     * @param pageable  pagination and sort
     * @return page of card responses
     */
    Page<CardResponse> findAll(String name, String supertype, String rarity, String type, Pageable pageable);

    /**
     * Lightweight version of {@link #findAll} returning only the fields needed
     * for grid/list views (id, name, supertype, types, rarity, hp, image URLs).
     * Use for catalog/collection grids to reduce payload size.
     */
    Page<CardSummaryResponse> findAllSummaries(String name, String supertype, String rarity, String type, Pageable pageable);

    /**
     * Returns the card with the given ID.
     *
     * @param id card ID, e.g. "xy1-1"
     * @return card response
     * @throws org.springframework.web.server.ResponseStatusException 404 if not found
     */
    CardResponse findById(String id);

    /**
     * Returns a short fingerprint of the catalog state, used as ETag for
     * client-side HTTP caching of summary endpoints. Recomputes if the
     * catalog grew or any card was updated.
     */
    String catalogVersion();
}
