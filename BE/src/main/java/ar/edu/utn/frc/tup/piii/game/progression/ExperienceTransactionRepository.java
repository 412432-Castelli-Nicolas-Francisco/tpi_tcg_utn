package ar.edu.utn.frc.tup.piii.game.progression;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface ExperienceTransactionRepository extends JpaRepository<ExperienceTransaction, Long> {

    Optional<ExperienceTransaction> findByUserIdAndGameId(Long userId, Long gameId);

    @Query("""
        select coalesce(sum(t.appliedXp), 0)
        from ExperienceTransaction t
        where t.userId = :userId and t.createdAt >= :start and t.createdAt < :end
        """)
    long sumAppliedXpForDay(
        @Param("userId") Long userId,
        @Param("start") LocalDateTime start,
        @Param("end") LocalDateTime end
    );
}
