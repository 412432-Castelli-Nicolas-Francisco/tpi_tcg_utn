package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

public interface GameState {

    void onEnter(GameContext context);

    void handleAction(GameContext context, GameAction action);

    void onExit(GameContext context);

    String getName();
}
