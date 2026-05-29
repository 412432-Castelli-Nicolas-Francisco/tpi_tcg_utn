package ar.edu.utn.frc.tup.piii.lobby.repository;

import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SkillRatingRepository extends JpaRepository<SkillRating, Long> {

    Optional<SkillRating> findByUserId(Long userId);
}
