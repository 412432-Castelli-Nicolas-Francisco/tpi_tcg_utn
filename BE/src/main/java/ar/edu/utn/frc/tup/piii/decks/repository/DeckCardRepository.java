package ar.edu.utn.frc.tup.piii.decks.repository;

import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface DeckCardRepository extends JpaRepository<DeckCard, Long> {

    List<DeckCard> findByDeckId(Long deckId);

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from DeckCard dc where dc.deckId = :deckId")
    void deleteByDeckId(@Param("deckId") Long deckId);
}
