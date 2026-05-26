package ar.edu.utn.frc.tup.piii.shop.repository;

import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPackCard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BoosterPackCardRepository extends JpaRepository<BoosterPackCard, Long> {

    List<BoosterPackCard> findByBoosterPackIdAndRarity(Long boosterPackId, String rarity);
}
