package ar.edu.utn.frc.tup.piii.cards.repository;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Spring Data JPA repository for Card entities.
 * Supports paginated search with optional filters: name (ILIKE), supertype, rarity, type (array).
 */
@Repository
public interface CardRepository extends JpaRepository<Card, String> {

    /**
     * Finds cards matching all provided optional filters.
     * Null parameters are treated as "no filter" (match all).
     *
     * @param name      partial name match (case-insensitive), or null
     * @param supertype exact supertype match, or null
     * @param rarity    exact rarity match, or null
     * @param type      energy type that must appear in the types[] array, or null
     * @param pageable  pagination and sorting
     * @return page of matching cards
     */
    @Query(
        value = "SELECT * FROM cards_catalog "
            + "WHERE (CAST(:name AS text) IS NULL OR LOWER(name) LIKE LOWER('%' || :name || '%')) "
            + "AND (CAST(:supertype AS text) IS NULL OR supertype = :supertype) "
            + "AND (CAST(:rarity AS text) IS NULL OR rarity = :rarity) "
            + "AND (CAST(:type AS text) IS NULL OR :type = ANY(types))",
        countQuery = "SELECT COUNT(*) FROM cards_catalog "
            + "WHERE (CAST(:name AS text) IS NULL OR LOWER(name) LIKE LOWER('%' || :name || '%')) "
            + "AND (CAST(:supertype AS text) IS NULL OR supertype = :supertype) "
            + "AND (CAST(:rarity AS text) IS NULL OR rarity = :rarity) "
            + "AND (CAST(:type AS text) IS NULL OR :type = ANY(types))",
        nativeQuery = true
    )
    Page<Card> findAllWithFilters(@Param("name") String name,
                                  @Param("supertype") String supertype,
                                  @Param("rarity") String rarity,
                                  @Param("type") String type,
                                  Pageable pageable);
}
