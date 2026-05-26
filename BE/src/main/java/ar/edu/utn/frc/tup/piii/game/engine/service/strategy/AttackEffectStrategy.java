package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;

public interface AttackEffectStrategy {

    void apply(InPlayPokemon target, GameContext ctx, StatusEffectManager manager);

    boolean matches(String effectText);
}
