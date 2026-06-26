package ar.edu.utn.frc.tup.piii.game.repository;

import ar.edu.utn.frc.tup.piii.game.entity.Game;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface GameRepository extends JpaRepository<Game, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from Game g where g.id = :id")
    Optional<Game> findByIdForUpdate(@Param("id") Long id);

    Optional<Game> findByRoomCode(String roomCode);

    List<Game> findByPlayer1IdOrPlayer2Id(Long player1Id, Long player2Id);

    Optional<Game> findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
        String player1Status,
        Long player1Id,
        String player2Status,
        Long player2Id
    );

    /**
     * Returns the ACTIVE games a user is currently playing (as player1 or
     * player2), most recent first. Used to enrich friend presence with the
     * in-game match type (PVE / QUEUE / ROOM).
     */
    @Query("select g from Game g where g.status = 'ACTIVE' "
        + "and (g.player1Id = :userId or g.player2Id = :userId) "
        + "order by g.startedAt desc, g.id desc")
    List<Game> findActiveByPlayer(@Param("userId") Long userId);

    /** Used by TurnTimeoutJob to pick up expired turns. */
    List<Game> findByStatusAndNextTimeoutAtLessThanEqual(String status, LocalDateTime cutoff);

    /** Used by TurnTimeoutJob to pick up expired visible turn clocks. */
    List<Game> findByStatusAndTurnDeadlineAtLessThanEqual(String status, LocalDateTime cutoff);

    /**
     * Picks up games stuck in SETUP (turn_number = 0, current_turn_player_id is null)
     * whose deadline expired long ago. These never reach the regular timeout job
     * because that one skips rows with null currentPlayerId. Used by
     * {@code SetupAbandonCleanupJob} to mark them as FINISHED so the user does
     * not accumulate dozens of ACTIVE rows from clicking "play" then closing
     * the tab before confirming setup.
     */
    List<Game> findByStatusAndTurnNumberAndCurrentTurnPlayerIdIsNullAndNextTimeoutAtLessThan(
        String status, int turnNumber, LocalDateTime cutoff);
}
