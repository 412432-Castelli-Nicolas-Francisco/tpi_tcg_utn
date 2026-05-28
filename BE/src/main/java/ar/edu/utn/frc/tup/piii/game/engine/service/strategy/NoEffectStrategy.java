package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;

public class NoEffectStrategy implements AttackEffectStrategy {

    @Override
    public void apply(InPlayPokemon target, GameContext ctx, StatusEffectManager manager) {
    }

    @Override
    public boolean matches(String effectText) {
        return true;
    }
}
