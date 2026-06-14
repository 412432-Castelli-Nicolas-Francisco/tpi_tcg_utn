package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

import java.util.List;
import java.util.Objects;

/**
 * Selects the correct BotStrategy at runtime based on the game's bot difficulty
 * stored in GameContext. This allows a single BotTurnService instance (singleton
 * inside GameEngine) to serve games of different difficulties simultaneously.
 */
public class BotStrategyRouter implements BotStrategy {

    private final BotStrategy easyStrategy;
    private final BotStrategy mediumStrategy;
    private final BotStrategy hardStrategy;

    public BotStrategyRouter(BotStrategy easyStrategy, BotStrategy mediumStrategy, BotStrategy hardStrategy) {
        this.easyStrategy = Objects.requireNonNull(easyStrategy);
        this.mediumStrategy = Objects.requireNonNull(mediumStrategy);
        this.hardStrategy = Objects.requireNonNull(hardStrategy);
    }

    @Override
    public List<GameAction> getAvailableActions(GameContext context) {
        return delegate(context).getAvailableActions(context);
    }

    @Override
    public GameAction chooseAction(GameContext context) {
        return delegate(context).chooseAction(context);
    }

    private BotStrategy delegate(GameContext context) {
        if (context == null || context.getBotDifficulty() == null) {
            return easyStrategy;
        }
        return switch (context.getBotDifficulty().toUpperCase()) {
            case "HARD"   -> hardStrategy;
            case "MEDIUM" -> mediumStrategy;
            default       -> easyStrategy;
        };
    }
}
