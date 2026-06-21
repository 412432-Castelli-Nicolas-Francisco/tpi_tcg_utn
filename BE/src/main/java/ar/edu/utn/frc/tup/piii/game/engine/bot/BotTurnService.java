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
import java.util.function.LongFunction;
import java.util.random.RandomGenerator;

public class BotTurnService {

    private static final int INITIAL_MIN_DELAY_MS = 1000;
    private static final int INITIAL_MAX_DELAY_MS = 1700;
    private static final int BETWEEN_MIN_DELAY_MS = 900;
    private static final int BETWEEN_MAX_DELAY_MS = 1600;
    private static final int AFTER_ATTACK_MIN_DELAY_MS = 1900;
    private static final int AFTER_ATTACK_MAX_DELAY_MS = 2800;
    private static final int BEFORE_END_TURN_MIN_DELAY_MS = 1300;
    private static final int BEFORE_END_TURN_MAX_DELAY_MS = 2100;
    private static final int MAX_ACTIONS_PER_TURN = 16;

    private final BotStrategy strategy;
    private final BotActionExecutor executor;
    private final BotDelay delay;
    private final RandomGenerator random;
    /** Reloads a fresh GameContext after each persisted action; null = no reload (tests). */
    private final LongFunction<GameContext> contextReloader;

    public BotTurnService(BotStrategy strategy, BotActionExecutor executor) {
        this(strategy, executor, new ThreadSleepBotDelay(), new SecureRandom(), null);
    }

    public BotTurnService(
        BotStrategy strategy,
        BotActionExecutor executor,
        BotDelay delay,
        RandomGenerator random
    ) {
        this(strategy, executor, delay, random, null);
    }

    public BotTurnService(
        BotStrategy strategy,
        BotActionExecutor executor,
        BotDelay delay,
        RandomGenerator random,
        LongFunction<GameContext> contextReloader
    ) {
        this.strategy = Objects.requireNonNull(strategy);
        this.executor = Objects.requireNonNull(executor);
        this.delay = Objects.requireNonNull(delay);
        this.random = Objects.requireNonNull(random);
        this.contextReloader = contextReloader;
    }

    public GameActionResult executeBotTurn(GameContext context) {
        if (context == null) {
            return GameActionResult.failure("Bot has no context");
        }
        final Long actingPlayerId;
        if (context.isAwaitingBenchSelection()) {
            actingPlayerId = context.getAwaitingBenchSelectionPlayerId();
        } else if (context.isAwaitingAttachSelection()) {
            actingPlayerId = context.getAwaitingAttachSelectionPlayerId();
        } else if (context.isAwaitingEnergyMoveSelection()) {
            actingPlayerId = context.getAwaitingEnergyMovePlayerId();
        } else if (context.isAwaitingSwitchSelection()) {
            actingPlayerId = context.getAwaitingSwitchPlayerId();
        } else if (context.isAwaitingDeckSearchSelection()) {
            actingPlayerId = context.getAwaitingDeckSearchPlayerId();
        } else if (context.isAwaitingReplacement()) {
            actingPlayerId = context.getAwaitingReplacementPlayerId();
        } else if (context.isAwaitingPrize()) {
            actingPlayerId = context.getAwaitingPrizePlayerId();
        } else {
            actingPlayerId = context.getCurrentTurnPlayerId();
        }
        GameContext current = context;
        GameActionResult lastResult = null;
        GameAction previousAction = null;
        for (int i = 0; i < MAX_ACTIONS_PER_TURN && shouldContinue(current, actingPlayerId); i++) {
            GameAction action = selectNextAction(current);
            if (action == null) {
                return lastResult == null
                    ? GameActionResult.failure("Bot has no valid action")
                    : lastResult;
            }

            delay.delay(nextDelayMillis(i, previousAction, action));
            lastResult = executor.execute(current, action);
            if (lastResult == null || !lastResult.success()) {
                return lastResult == null ? GameActionResult.failure("Bot action returned no result") : lastResult;
            }
            previousAction = action;
            if (isTurnEndingAction(action)) {
                return lastResult;
            }

            if (contextReloader != null) {
                GameContext refreshed = contextReloader.apply(current.getGameId());
                if (refreshed == null || refreshed.isFinished()) {
                    return lastResult;
                }
                current = refreshed;
            }

        }
        return lastResult == null ? GameActionResult.failure("Bot turn reached action limit") : lastResult;
    }

    private boolean shouldContinue(GameContext context, Long actingPlayerId) {
        if (context == null || context.isFinished()) {
            return false;
        }
        if (context.isAwaitingBenchSelection()) {
            return Objects.equals(context.getAwaitingBenchSelectionPlayerId(), actingPlayerId);
        }
        if (context.isAwaitingAttachSelection()) {
            return Objects.equals(context.getAwaitingAttachSelectionPlayerId(), actingPlayerId);
        }
        if (context.isAwaitingEnergyMoveSelection()) {
            return Objects.equals(context.getAwaitingEnergyMovePlayerId(), actingPlayerId);
        }
        if (context.isAwaitingSwitchSelection()) {
            return Objects.equals(context.getAwaitingSwitchPlayerId(), actingPlayerId);
        }
        if (context.isAwaitingDeckSearchSelection()) {
            return Objects.equals(context.getAwaitingDeckSearchPlayerId(), actingPlayerId);
        }
        if (context.isAwaitingReplacement()) {
            return Objects.equals(context.getAwaitingReplacementPlayerId(), actingPlayerId);
        }
        if (context.isAwaitingPrize()) {
            return Objects.equals(context.getAwaitingPrizePlayerId(), actingPlayerId);
        }
        // Stop if the turn has already passed to the opponent.
        return Objects.equals(context.getCurrentTurnPlayerId(), actingPlayerId);
    }

    private GameAction selectNextAction(GameContext context) {
        List<GameAction> actions = strategy.getAvailableActions(context);
        if (actions.isEmpty()) {
            return null;
        }

        if (strategy instanceof BotTacticalStrategy tacticalStrategy) {
            GameAction tactical = tacticalStrategy.chooseAction(context, actions);
            if (tactical != null && actions.contains(tactical)) {
                return tactical;
            }
        }

        Optional<GameAction> bench = firstOfType(actions, ActionType.SELECT_BENCH_TARGETS);
        if (bench.isPresent()) {
            return bench.get();
        }

        Optional<GameAction> switchTarget = firstOfType(actions, ActionType.SELECT_SWITCH_TARGET);
        if (switchTarget.isPresent()) {
            return switchTarget.get();
        }

        Optional<GameAction> energyMove = firstOfType(actions, ActionType.SELECT_ENERGY_MOVE);
        if (energyMove.isPresent()) {
            return energyMove.get();
        }

        Optional<GameAction> prize = firstOfType(actions, ActionType.TAKE_PRIZE);
        if (prize.isPresent()) {
            return prize.get();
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

        Optional<GameAction> supporter = firstOfType(actions, ActionType.PLAY_SUPPORTER);
        if (supporter.isPresent()) return supporter.get();

        Optional<GameAction> item = firstOfType(actions, ActionType.PLAY_ITEM);
        if (item.isPresent()) return item.get();

        Optional<GameAction> tool = firstOfType(actions, ActionType.PLAY_TOOL);
        if (tool.isPresent()) return tool.get();

        Optional<GameAction> stadium = firstOfType(actions, ActionType.PLAY_STADIUM);
        if (stadium.isPresent()) return stadium.get();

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
        // DECLARE_ATTACK is intentionally NOT terminal: after a KO the state becomes
        // AWAIT_PRIZE for the attacker. If we returned here, the bot would exit the loop
        // and nobody would re-trigger it to take the prize, leaving the game stuck.
        // shouldContinue() + the context reload guard stop the loop once the turn passes
        // to the opponent (currentTurnPlayerId changes) or the game finishes.
        //
        // REPLACE_ACTIVE_AFTER_KO is also NOT terminal: EndPhase can hand control straight
        // back to the bot for its main turn; see comment history for that case.
        return action.type() == ActionType.END_TURN;
    }

    private long nextDelayMillis(int actionIndex, GameAction previousAction, GameAction nextAction) {
        if (actionIndex == 0) {
            return randomDelay(INITIAL_MIN_DELAY_MS, INITIAL_MAX_DELAY_MS);
        }
        if (previousAction != null && previousAction.type() == ActionType.DECLARE_ATTACK) {
            return randomDelay(AFTER_ATTACK_MIN_DELAY_MS, AFTER_ATTACK_MAX_DELAY_MS);
        }
        if (nextAction.type() == ActionType.END_TURN) {
            return randomDelay(BEFORE_END_TURN_MIN_DELAY_MS, BEFORE_END_TURN_MAX_DELAY_MS);
        }
        return randomDelay(BETWEEN_MIN_DELAY_MS, BETWEEN_MAX_DELAY_MS);
    }

    private long randomDelay(int minMillis, int maxMillis) {
        return minMillis + random.nextInt(maxMillis - minMillis + 1);
    }
}
