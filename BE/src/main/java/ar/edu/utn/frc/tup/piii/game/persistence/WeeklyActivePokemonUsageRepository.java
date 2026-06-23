package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.persistence.entity.WeeklyActivePokemonUsage;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.WeeklyActivePokemonUsageId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WeeklyActivePokemonUsageRepository
    extends JpaRepository<WeeklyActivePokemonUsage, WeeklyActivePokemonUsageId> {
}
