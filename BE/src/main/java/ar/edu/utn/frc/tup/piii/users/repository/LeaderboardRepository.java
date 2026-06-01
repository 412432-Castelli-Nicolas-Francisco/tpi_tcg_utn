package ar.edu.utn.frc.tup.piii.users.repository;

import ar.edu.utn.frc.tup.piii.users.entity.LeaderboardViewEntry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface LeaderboardRepository extends JpaRepository<LeaderboardViewEntry, Long> {

    @Query(
        value = "SELECT * FROM leaderboard WHERE user_id IN (SELECT user_id FROM skill_ratings) ORDER BY skill_rating DESC",
        countQuery = "SELECT COUNT(*) FROM leaderboard WHERE user_id IN (SELECT user_id FROM skill_ratings)",
        nativeQuery = true
    )
    Page<LeaderboardViewEntry> findPvpLeaderboard(Pageable pageable);

    @Query(
        value = "SELECT * FROM leaderboard ORDER BY skill_rating DESC",
        countQuery = "SELECT COUNT(*) FROM leaderboard",
        nativeQuery = true
    )
    Page<LeaderboardViewEntry> findAllLeaderboard(Pageable pageable);
}
