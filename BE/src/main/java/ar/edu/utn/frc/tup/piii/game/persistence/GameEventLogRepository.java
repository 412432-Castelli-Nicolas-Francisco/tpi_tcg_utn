package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameEventLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface GameEventLogRepository extends JpaRepository<GameEventLog, Long> {
}
