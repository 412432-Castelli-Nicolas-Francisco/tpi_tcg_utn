package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;

import java.util.List;
import java.util.Map;
import java.util.Objects;

public class AwaitPrizeState extends AbstractEmptyState {

    private static final String PRIZE_TAKEN = "PRIZE_TAKEN";
    private static final String ACTIVE_REPLACEMENT_REQUIRED = "ACTIVE_REPLACEMENT_REQUIRED";

    private final StatusEffectManager statusEffectManager;
    private final CardHandlerRegistry registry;
    private final VictoryConditionChecker victoryConditionChecker;

    public AwaitPrizeState(StatusEffectManager statusEffectManager, CardHandlerRegistry registry) {
        this(statusEffectManager, registry, new VictoryConditionChecker());
    }

    public AwaitPrizeState(
        StatusEffectManager statusEffectManager,
        CardHandlerRegistry registry,
        VictoryConditionChecker victoryConditionChecker
    ) {
        this.statusEffectManager = Objects.requireNonNull(statusEffectManager);
        this.registry = Objects.requireNonNull(registry);
        this.victoryConditionChecker = Objects.requireNonNull(victoryConditionChecker);
    }

    @Override
    public String getName() {
        return "AWAIT_PRIZE";
    }

    @Override
    public void handleAction(GameContext ctx, GameAction action) {
        if (action.type() != ActionType.TAKE_PRIZE) {
            ctx.setLastResult(GameActionResult.failure("Must take your prize first"));
            return;
        }
        if (!action.playerId().equals(ctx.getAwaitingPrizePlayerId())) {
            ctx.setLastResult(GameActionResult.failure("Only the prize-taking player can take prizes"));
            return;
        }

        PlayerBoard prizeBoard = ctx.getPlayerBoard(action.playerId());
        int taken = takePrizes(prizeBoard, ctx.getPendingPrizesCount());

        ctx.setAwaitingPrize(false);
        ctx.setAwaitingPrizePlayerId(null);
        ctx.setPendingPrizesCount(0);

        ctx.enqueueEvent(GameEvent.builder()
            .eventType(PRIZE_TAKEN)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", action.playerId(),
                "count", taken,
                "prizesRemaining", prizeBoard.getPrizesCount()
            ))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));

        victoryConditionChecker.checkPrizesWon(ctx, action.playerId());
        if (ctx.isFinished()) {
            ctx.setPendingReplacementPlayerId(null);
            return;
        }

        resolvePendingReplacement(ctx);

        ctx.transitionTo(new EndPhaseState(statusEffectManager, registry));
    }

    /**
     * KO resolution may have deferred an active-replacement prompt for the KO'd player until
     * we knew whether taking this prize would end the game. Now that the game is confirmed to
     * continue, request the replacement so "select active" never overlaps "You Win".
     */
    private void resolvePendingReplacement(GameContext ctx) {
        Long playerId = ctx.getPendingReplacementPlayerId();
        if (playerId == null) {
            return;
        }
        ctx.setPendingReplacementPlayerId(null);
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(playerId);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ACTIVE_REPLACEMENT_REQUIRED)
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", playerId))
            .build());
    }

    private int takePrizes(PlayerBoard board, int count) {
        int taken = 0;
        while (taken < count && board.getPrizesCount() > 0) {
            if (!board.getPrizes().isEmpty()) {
                board.getHand().add(board.getPrizes().remove(0));
            }
            board.setPrizesCount(board.getPrizesCount() - 1);
            taken++;
        }
        return taken;
    }
}
