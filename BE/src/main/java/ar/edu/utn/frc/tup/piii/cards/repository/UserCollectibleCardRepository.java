package ar.edu.utn.frc.tup.piii.cards.repository;

import ar.edu.utn.frc.tup.piii.cards.entity.UserCollectibleCard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserCollectibleCardRepository extends JpaRepository<UserCollectibleCard, Long> {

    List<UserCollectibleCard> findAllByUserId(Long userId);
}
