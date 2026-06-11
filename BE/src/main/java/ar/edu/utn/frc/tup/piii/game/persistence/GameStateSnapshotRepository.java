package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameStateSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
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

    /**
     * Deletes all snapshots of the given game except the {@code keep} most recent
     * (by id DESC, same ordering used by {@link #findTopByGameIdOrderByIdDesc}).
     * Called when the match is closed so each finished game retains only a tail
     * of snapshots — enough to inspect the final state, not enough to bloat the
     * table over time. Caller must run inside a transaction.
     */
    @Modifying
    @Query(value = """
        DELETE FROM game_state_snapshots
        WHERE game_id = :gameId
          AND id NOT IN (
              SELECT id FROM game_state_snapshots
              WHERE game_id = :gameId
              ORDER BY id DESC
              LIMIT :keep
          )
        """, nativeQuery = true)
    int deleteOldSnapshotsKeepingLatest(@Param("gameId") Long gameId, @Param("keep") int keep);
}
