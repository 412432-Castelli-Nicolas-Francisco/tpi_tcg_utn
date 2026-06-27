package ar.edu.utn.frc.tup.piii.game.engine.port;

import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;

import java.util.List;
import java.util.Optional;

public interface AttackEffectRepositoryPort {

    Optional<AttackEffect> findByCardIdAndAttackNameAndEffectType(
        String cardId,
        String attackName,
        String effectType
    );

    List<AttackEffect> findByCardId(String cardId);
}
