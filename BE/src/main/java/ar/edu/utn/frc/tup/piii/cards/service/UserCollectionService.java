package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionStatsResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionViewResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface UserCollectionService {

    /**
     * Returns all cards owned by the given user with their quantities.
     *
     * @param userId the authenticated user's ID
     * @return list of collection items, empty if the user has no cards yet
     */
    List<CollectionItemResponse> getMyCollection(Long userId);

    /**
     * Returns a paginated list of cards owned by the given user.
     *
     * @param userId          the authenticated user's ID
     * @param collectionFilter 'all', 'owned', or 'missing'
     * @param pageable         pagination and sort
     * @return page of collection items
     */
    Page<CollectionItemResponse> getMyCollectionPage(Long userId, String collectionFilter, Pageable pageable);

    /**
     * Returns collection statistics for the given user.
     *
     * @param userId the authenticated user's ID
     * @return stats including counts, distributions, and recently obtained cards
     */
    CollectionStatsResponse getCollectionStats(Long userId);

    /**
     * Aggregated view used by the Collection screen — composes the catalog
     * summary, owned items, and stats into a single response.
     */
    CollectionViewResponse getCollectionView(Long userId);
}
