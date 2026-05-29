package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameStateSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface GameStateSnapshotRepository extends JpaRepository<GameStateSnapshot, Long> {

    /**
     * The latest snapshot is the one with the highest auto-increment id.
     * Ordering by turnNumber alone is non-deterministic because many snapshots
     * share the same turn (all of SETUP uses turn 0), which can return stale state.
     */
    Optional<GameStateSnapshot> findTopByGameIdOrderByIdDesc(Long gameId);
}
