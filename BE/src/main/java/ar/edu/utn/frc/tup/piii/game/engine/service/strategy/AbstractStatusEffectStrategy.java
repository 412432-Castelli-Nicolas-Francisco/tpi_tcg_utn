package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;

import java.util.Locale;

abstract class AbstractStatusEffectStrategy implements AttackEffectStrategy {

    private final String token;
    private final StatusCondition condition;

    AbstractStatusEffectStrategy(String token, StatusCondition condition) {
        this.token = token;
        this.condition = condition;
    }

    @Override
    public void apply(InPlayPokemon target, GameContext ctx, StatusEffectManager manager) {
        manager.applyStatus(target, condition, ctx);
    }

    @Override
    public boolean matches(String effectText) {
        return effectText != null && effectText.toLowerCase(Locale.ROOT).contains(token.toLowerCase(Locale.ROOT));
    }
}
