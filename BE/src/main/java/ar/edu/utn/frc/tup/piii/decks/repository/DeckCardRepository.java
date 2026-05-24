package ar.edu.utn.frc.tup.piii.decks.repository;

import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface DeckCardRepository extends JpaRepository<DeckCard, Long> {

    List<DeckCard> findByDeckId(Long deckId);

    @Transactional
    void deleteByDeckId(Long deckId);
}
