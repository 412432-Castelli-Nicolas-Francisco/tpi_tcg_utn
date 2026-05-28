package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameStateSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface GameStateSnapshotRepository extends JpaRepository<GameStateSnapshot, Long> {

    Optional<GameStateSnapshot> findTopByGameIdOrderByTurnNumberDesc(Long gameId);
}
