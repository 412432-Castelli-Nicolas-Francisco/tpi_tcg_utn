package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

import java.util.List;

public interface BotStrategy {

    List<GameAction> getAvailableActions(GameContext context);

    GameAction chooseAction(GameContext context);
}
