package ar.edu.utn.frc.tup.piii.decks.repository;

import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeckRepository extends JpaRepository<Deck, Long> {

    List<Deck> findByUserId(Long userId);

    List<Deck> findByIsStarterTrue();

    List<Deck> findByIsStarterTrueAndUserIdIsNull();

    List<Deck> findByUserIdAndIsStarterTrue(Long userId);

    Optional<Deck> findByUserIdAndIsFavoriteTrue(Long userId);
}
