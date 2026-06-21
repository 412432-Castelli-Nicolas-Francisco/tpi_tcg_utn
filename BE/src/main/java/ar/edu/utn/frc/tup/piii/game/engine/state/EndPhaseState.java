package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.ActivePokemonEventFactory;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;

import java.util.List;
import java.util.Map;
import java.util.Objects;

public class EndPhaseState extends AbstractEmptyState {

    private final StatusEffectManager statusEffectManager;
    private final CardHandlerRegistry registry;
    private final VictoryConditionChecker victoryConditionChecker;
    private final CardMapper cardMapper;

    public EndPhaseState() {
        this(defaultRegistry());
    }

    private EndPhaseState(CardHandlerRegistry registry) {
        this(new StatusEffectManager(new SecureRandomizer(), registry), registry);
    }

    public EndPhaseState(StatusEffectManager statusEffectManager, CardHandlerRegistry registry) {
        this(statusEffectManager, registry, new VictoryConditionChecker(), new CardMapper());
    }

    public EndPhaseState(
        StatusEffectManager statusEffectManager,
        CardHandlerRegistry registry,
        VictoryConditionChecker victoryConditionChecker,
        CardMapper cardMapper
    ) {
        this.statusEffectManager = Objects.requireNonNull(statusEffectManager);
        this.registry = Objects.requireNonNull(registry);
        this.victoryConditionChecker = Objects.requireNonNull(victoryConditionChecker);
        this.cardMapper = Objects.requireNonNull(cardMapper);
    }

    @Override
    public void onEnter(GameContext context) {
        if (context == null || context.getBoard() == null) {
            return;
        }

        propagateEndTurn(context);
        statusEffectManager.processBetweenTurns(context);
        advanceToOpponentTurnIfReady(context);
    }

    /**
     * Final step of end-of-turn: hand control to the opponent's DrawPhase.
     * Bailed out when the match has ended or a KO replacement is still pending; in the
     * replacement case, handleAction calls this back after the bench swap clears the flag.
     */
    private void advanceToOpponentTurnIfReady(GameContext context) {
        if (context.isFinished() || context.isAwaitingReplacement()) {
            return;
        }
        context.setFirstTurn(false);
        context.setFirstTurnAttackBlocked(false);
        if (context.getCurrentTurnPlayerId() != null) {
            context.setCurrentTurnPlayerId(context.getOpponentId(context.getCurrentTurnPlayerId()));
        }
        context.transitionTo(new DrawPhaseState(
            victoryConditionChecker,
            cardMapper,
            registry,
            statusEffectManager
        ));
    }

    @Override
    public void handleAction(GameContext context, GameAction action) {
        // When a KO happens at the very end of a turn, the engine parks here with
        // awaitingReplacement still pending. AbstractEmptyState would reject every
        // action — including the bot's REPLACE_ACTIVE_AFTER_KO — leaving the match
        // stuck in END_PHASE. Accept the replacement, then re-enter to resume the
        // normal end-of-turn → DrawPhase transition.
        if (action != null
            && action.type() == ActionType.REPLACE_ACTIVE_AFTER_KO
            && context != null
            && context.isAwaitingReplacement()
            && Objects.equals(action.playerId(), context.getAwaitingReplacementPlayerId())) {
            resolveReplacement(context, action);
            return;
        }
        super.handleAction(context, action);
    }

    private void resolveReplacement(GameContext ctx, GameAction action) {
        PlayerBoard board = ctx.getPlayerBoard(action.playerId());
        InPlayPokemon replacement = board.getBench().stream()
            .filter(p -> Objects.equals(p.getInstanceId(), action.targetPokemonId()))
            .findFirst()
            .orElse(null);
        if (replacement == null) {
            ctx.setLastResult(GameActionResult.failure(
                "Replacement Pokemon not on bench: " + (action.targetPokemonId() == null ? "" : action.targetPokemonId())));
            return;
        }
        board.getBench().remove(replacement);
        board.setActive(replacement);
        ctx.enqueueEvent(ActivePokemonEventFactory.entered(
            ctx.getGameId(), action.playerId(), replacement, ActivePokemonEventFactory.SOURCE_REPLACEMENT));
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("ACTIVE_REPLACED")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", action.playerId(),
                "newActiveInstanceId", replacement.getInstanceId()
            ))
            .build());
        ctx.setLastResult(GameActionResult.success(List.of()));
        if (ctx.activateNextPendingReplacement()) {
            ctx.enqueueEvent(GameEvent.builder()
                .eventType("ACTIVE_REPLACEMENT_REQUIRED")
                .gameId(ctx.getGameId())
                .payload(Map.of("playerId", ctx.getAwaitingReplacementPlayerId()))
                .build());
            return;
        }
        // Resume end-of-turn flow: hand control over to the opponent's DrawPhase.
        // Skip propagateEndTurn / processBetweenTurns — both already ran when the
        // state was first entered, and re-running would double-tick poison/burn.
        advanceToOpponentTurnIfReady(ctx);
    }

    @Override
    public String getName() {
        return "END_PHASE";
    }

    private void propagateEndTurn(GameContext context) {
        List<CardHandler> handlers = context.getCurrentTurnPlayerId() == null
            ? registry.getActiveHandlers(context.getBoard())
            : registry.getActiveHandlersOrdered(context.getBoard(), context.getCurrentTurnPlayerId());

        PlayerBoard endingBoard = context.getCurrentTurnPlayerId() == null
            ? null
            : context.getPlayerBoard(context.getCurrentTurnPlayerId());
        if (endingBoard == null || endingBoard.getActive() == null) {
            return;
        }
        EndTurnContext endTurnContext = new EndTurnContext(endingBoard.getActive(), endingBoard.getUserId());
        for (CardHandler handler : handlers) {
            handler.onEndTurn(endTurnContext, context);
        }
    }

    private static CardHandlerRegistry defaultRegistry() {
        return new CardHandlerRegistry(List.of());
    }
}
