package ar.edu.utn.frc.tup.piii.game.persistence.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class WeeklyActivePokemonUsageId implements Serializable {
    private LocalDate weekStart;
    private String cardId;
}
