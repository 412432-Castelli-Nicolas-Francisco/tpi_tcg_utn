package ar.edu.utn.frc.tup.piii.users.repository;

import ar.edu.utn.frc.tup.piii.users.entity.LeaderboardViewEntry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LeaderboardRepository extends JpaRepository<LeaderboardViewEntry, Long> {

    @Query(
        value = "SELECT * FROM leaderboard WHERE user_id IN (SELECT user_id FROM skill_ratings) ORDER BY skill_rating DESC, user_id ASC",
        countQuery = "SELECT COUNT(*) FROM leaderboard WHERE user_id IN (SELECT user_id FROM skill_ratings)",
        nativeQuery = true
    )
    Page<LeaderboardViewEntry> findPvpLeaderboard(Pageable pageable);

    @Query(
        value = "SELECT * FROM leaderboard ORDER BY skill_rating DESC, user_id ASC",
        countQuery = "SELECT COUNT(*) FROM leaderboard",
        nativeQuery = true
    )
    Page<LeaderboardViewEntry> findAllLeaderboard(Pageable pageable);

    @Query(
        value = "SELECT COUNT(*) + 1 FROM leaderboard "
            + "WHERE skill_rating > :rating OR (skill_rating = :rating AND user_id < :userId)",
        nativeQuery = true
    )
    int findAllRank(@Param("rating") int rating, @Param("userId") long userId);

    @Query(
        value = "SELECT COUNT(*) + 1 FROM leaderboard "
            + "WHERE user_id IN (SELECT user_id FROM skill_ratings) "
            + "AND (skill_rating > :rating OR (skill_rating = :rating AND user_id < :userId))",
        nativeQuery = true
    )
    int findPvpRank(@Param("rating") int rating, @Param("userId") long userId);
}
