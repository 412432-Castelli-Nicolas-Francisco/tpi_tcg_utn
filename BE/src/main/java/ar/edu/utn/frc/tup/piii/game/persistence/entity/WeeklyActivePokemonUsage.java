package ar.edu.utn.frc.tup.piii.game.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "weekly_active_pokemon_usage")
@IdClass(WeeklyActivePokemonUsageId.class)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WeeklyActivePokemonUsage {

    @Id
    @Column(name = "week_start", nullable = false)
    private LocalDate weekStart;

    @Id
    @Column(name = "card_id", nullable = false, length = 20)
    private String cardId;

    @Column(name = "week_end", nullable = false)
    private LocalDate weekEnd;

    @Column(name = "uses", nullable = false)
    private Long uses;

    @Column(name = "calculated_at", nullable = false)
    private LocalDateTime calculatedAt;
}
