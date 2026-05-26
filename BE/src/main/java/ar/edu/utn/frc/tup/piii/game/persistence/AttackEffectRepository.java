package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AttackEffectRepository
        extends JpaRepository<AttackEffect, Long>, AttackEffectRepositoryPort {

    Optional<AttackEffect> findByCardIdAndAttackNameAndEffectType(
        String cardId,
        String attackName,
        String effectType
    );

    List<AttackEffect> findByCardId(String cardId);
}
