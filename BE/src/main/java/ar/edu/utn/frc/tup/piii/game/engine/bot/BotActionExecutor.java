package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

@FunctionalInterface
public interface BotActionExecutor {

    GameActionResult execute(GameContext context, GameAction action);
}
