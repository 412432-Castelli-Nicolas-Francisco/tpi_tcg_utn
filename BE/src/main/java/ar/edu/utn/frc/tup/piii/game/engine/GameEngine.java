package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;
import lombok.Getter;
import org.springframework.stereotype.Service;

import java.util.Objects;

@Service
public class GameEngine {

    @Getter
    private final DamageCalculator damageCalculator;

    @Getter
    private final StatusEffectManager statusEffectManager;

    public GameEngine(CardHandlerRegistry registry) {
        CardHandlerRegistry effectiveRegistry = Objects.requireNonNull(registry);
        this.damageCalculator = new DamageCalculator(effectiveRegistry);
        this.statusEffectManager = new StatusEffectManager(new SecureRandomizer(), effectiveRegistry);
    }

    public GameActionResult processAction(Long gameId, Long playerId, GameAction action) {
        return GameActionResult.failure("Game engine persistence is pending");
    }

    public Object getState(Long gameId, Long requestingPlayerId) {
        return null;
    }
}
