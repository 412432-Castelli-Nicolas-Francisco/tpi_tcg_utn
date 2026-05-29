package ar.edu.utn.frc.tup.piii.users.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

import java.math.BigDecimal;

@Entity
@Immutable
@Table(name = "leaderboard")
@Data
@NoArgsConstructor
public class LeaderboardViewEntry {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "username")
    private String username;

    @Column(name = "skill_rating")
    private int skillRating;

    @Column(name = "peak_rating")
    private int peakRating;

    @Column(name = "wins")
    private int wins;

    @Column(name = "losses")
    private int losses;

    @Column(name = "draws")
    private int draws;

    @Column(name = "total_games")
    private int totalGames;

    @Column(name = "win_percentage")
    private BigDecimal winPercentage;
}
