package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

import java.util.List;
import java.util.Objects;

public class BotAgent {

    private final BotStrategy strategy;

    public BotAgent() {
        this(new BotEasyStrategy());
    }

    public BotAgent(BotStrategy strategy) {
        this.strategy = Objects.requireNonNull(strategy);
    }

    public List<GameAction> getAvailableActions(GameContext context) {
        return strategy.getAvailableActions(context);
    }

    public GameAction chooseAction(GameContext context) {
        return strategy.chooseAction(context);
    }
}
