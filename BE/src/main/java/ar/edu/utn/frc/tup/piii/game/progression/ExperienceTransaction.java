package ar.edu.utn.frc.tup.piii.game.progression;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "experience_transactions")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExperienceTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "game_id", nullable = false)
    private Long gameId;
    @Column(name = "match_type", nullable = false)
    private String matchType;
    @Column(nullable = false)
    private String result;
    @Column(name = "base_xp", nullable = false)
    private int baseXp;
    @Column(name = "ko_xp", nullable = false)
    private int koXp;
    @Column(name = "requested_xp", nullable = false)
    private int requestedXp;
    @Column(name = "applied_xp", nullable = false)
    private int appliedXp;
    @Column(name = "experience_before", nullable = false)
    private long experienceBefore;
    @Column(name = "experience_after", nullable = false)
    private long experienceAfter;
    @Column(name = "level_before", nullable = false)
    private int levelBefore;
    @Column(name = "level_after", nullable = false)
    private int levelAfter;
    @Column(name = "daily_earned_after", nullable = false)
    private int dailyEarnedAfter;
    @Column(name = "rating_before", nullable = false)
    private int ratingBefore;
    @Column(name = "rating_after", nullable = false)
    private int ratingAfter;
    @Column(name = "league_before", nullable = false)
    private String leagueBefore;
    @Column(name = "league_after", nullable = false)
    private String leagueAfter;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
