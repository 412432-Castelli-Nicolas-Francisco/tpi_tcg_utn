package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;

import java.util.List;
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
