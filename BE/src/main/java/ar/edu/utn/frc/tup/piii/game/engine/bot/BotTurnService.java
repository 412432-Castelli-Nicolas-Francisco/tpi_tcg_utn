package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

import java.security.SecureRandom;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.random.RandomGenerator;

public class BotTurnService {

    private static final int MIN_DELAY_MS = 500;
    private static final int MAX_DELAY_MS = 1000;
    private static final int MAX_ACTIONS_PER_TURN = 16;

    private final BotStrategy strategy;
    private final BotActionExecutor executor;
    private final BotDelay delay;
    private final RandomGenerator random;

    public BotTurnService(BotStrategy strategy, BotActionExecutor executor) {
        this(strategy, executor, new ThreadSleepBotDelay(), new SecureRandom());
    }

    public BotTurnService(
        BotStrategy strategy,
        BotActionExecutor executor,
        BotDelay delay,
        RandomGenerator random
    ) {
        this.strategy = Objects.requireNonNull(strategy);
        this.executor = Objects.requireNonNull(executor);
        this.delay = Objects.requireNonNull(delay);
        this.random = Objects.requireNonNull(random);
    }

    public GameActionResult executeBotTurn(GameContext context) {
        GameActionResult lastResult = null;
        for (int i = 0; i < MAX_ACTIONS_PER_TURN && shouldContinue(context); i++) {
            GameAction action = selectNextAction(context);
            if (action == null) {
                return lastResult == null
                    ? GameActionResult.failure("Bot has no valid action")
                    : lastResult;
            }

            lastResult = executor.execute(context, action);
            if (lastResult == null || !lastResult.success()) {
                return lastResult == null ? GameActionResult.failure("Bot action returned no result") : lastResult;
            }
            if (isTurnEndingAction(action)) {
                return lastResult;
            }
            delay.delay(nextDelayMillis());
        }
        return lastResult == null ? GameActionResult.failure("Bot turn reached action limit") : lastResult;
    }

    private boolean shouldContinue(GameContext context) {
        return context != null && !context.isFinished();
    }

    private GameAction selectNextAction(GameContext context) {
        List<GameAction> actions = strategy.getAvailableActions(context);
        if (actions.isEmpty()) {
            return null;
        }

        Optional<GameAction> replacement = firstOfType(actions, ActionType.REPLACE_ACTIVE_AFTER_KO);
        if (replacement.isPresent()) {
            return replacement.get();
        }

        Optional<GameAction> basic = firstOfType(actions, ActionType.PLAY_BASIC_POKEMON);
        if (basic.isPresent()) {
            return basic.get();
        }

        Optional<GameAction> energy = firstOfType(actions, ActionType.ATTACH_ENERGY);
        if (energy.isPresent()) {
            return energy.get();
        }

        List<GameAction> attacks = actions.stream()
            .filter(action -> action.type() == ActionType.DECLARE_ATTACK)
            .toList();
        if (!attacks.isEmpty()) {
            return attacks.get(random.nextInt(attacks.size()));
        }

        return firstOfType(actions, ActionType.END_TURN).orElse(actions.get(0));
    }

    private Optional<GameAction> firstOfType(List<GameAction> actions, ActionType type) {
        return actions.stream()
            .filter(action -> action.type() == type)
            .min(Comparator.comparing(action -> action.cardId() == null ? "" : action.cardId()));
    }

    private boolean isTurnEndingAction(GameAction action) {
        return action.type() == ActionType.DECLARE_ATTACK
            || action.type() == ActionType.END_TURN
            || action.type() == ActionType.REPLACE_ACTIVE_AFTER_KO;
    }

    private long nextDelayMillis() {
        return MIN_DELAY_MS + random.nextInt(MAX_DELAY_MS - MIN_DELAY_MS + 1);
    }
}
