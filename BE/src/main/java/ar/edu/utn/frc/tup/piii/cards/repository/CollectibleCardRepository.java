package ar.edu.utn.frc.tup.piii.cards.repository;

import ar.edu.utn.frc.tup.piii.cards.entity.CollectibleCard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CollectibleCardRepository extends JpaRepository<CollectibleCard, Long> {

    List<CollectibleCard> findAllByDeletedAtIsNull();
}
