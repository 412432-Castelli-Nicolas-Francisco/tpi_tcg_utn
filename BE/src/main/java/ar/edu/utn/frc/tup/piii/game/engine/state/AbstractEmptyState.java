package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

abstract class AbstractEmptyState implements GameState {

    @Override
    public void onEnter(GameContext context) {
    }

    @Override
    public void handleAction(GameContext context, GameAction action) {
        context.setLastResult(GameActionResult.failure("Action is not supported in " + getName()));
    }

    @Override
    public void onExit(GameContext context) {
    }
}
