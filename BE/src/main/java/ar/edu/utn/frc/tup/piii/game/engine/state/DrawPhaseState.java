package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;

public class DrawPhaseState extends AbstractEmptyState {

    private static final String TURN_START = "TURN_START";
    private static final String CARD_DRAWN = "CARD_DRAWN";

    private final VictoryConditionChecker victoryConditionChecker;
    private final CardMapper cardMapper;
    private final CardHandlerRegistry handlerRegistry;
    private final StatusEffectManager statusEffectManager;

    public DrawPhaseState() {
        this(new VictoryConditionChecker(), new CardMapper(), null, null);
    }

    public DrawPhaseState(VictoryConditionChecker victoryConditionChecker) {
        this(victoryConditionChecker, new CardMapper(), null, null);
    }

    public DrawPhaseState(
        VictoryConditionChecker victoryConditionChecker,
        CardMapper cardMapper,
        CardHandlerRegistry handlerRegistry,
        StatusEffectManager statusEffectManager
    ) {
        this.victoryConditionChecker = Objects.requireNonNull(
            victoryConditionChecker,
            "victoryConditionChecker is required"
        );
        this.cardMapper = Objects.requireNonNull(cardMapper, "cardMapper is required");
        this.handlerRegistry = handlerRegistry;
        this.statusEffectManager = statusEffectManager;
    }

    @Override
    public void onEnter(GameContext context) {
        PlayerBoard activePlayerBoard = validateContext(context);
        if (activePlayerBoard == null) {
            return;
        }

        Long activePlayerId = context.getCurrentTurnPlayerId();
        context.setTurnNumber(context.getTurnNumber() + 1);
        context.setTurnStartedAt(Instant.now());
        context.resetTurnFlags();
        publishTurnStart(context, activePlayerId);

        if (context.isFirstTurn()) {
            // El jugador que empieza no roba ni puede evolucionar en su primer turno.
            // Los Pokémon quedan con turnsInPlay=0 (valor de setup) para que el check
            // existente de turnsInPlay<1 los bloquee naturalmente, igual que un Pokémon
            // recién jugado a mitad de turno.
            context.setFirstTurnAttackBlocked(true);
        } else {
            preparePokemonForTurn(activePlayerBoard.getAllPokemonInPlay());
            if (activePlayerBoard.getDeck().isEmpty()) {
                victoryConditionChecker.checkDeckEmpty(context);
                return;
            }
            String cardId = activePlayerBoard.getDeck().remove(0);
            activePlayerBoard.getHand().add(cardId);
            publishCardDrawn(context, activePlayerId, cardId, activePlayerBoard.getDeck().size());
        }

        context.setLastResult(GameActionResult.success(List.of()));
        if (handlerRegistry == null || statusEffectManager == null) {
            context.transitionTo(new MainPhaseState());
            return;
        }
        context.transitionTo(new MainPhaseState(cardMapper, handlerRegistry, statusEffectManager));
    }

    @Override
    public void handleAction(GameContext context, GameAction action) {
        if (action.type() != ActionType.CONFIRM_DRAW) {
            context.setLastResult(GameActionResult.failure("Action not supported in DRAW_PHASE: " + action.type()));
            return;
        }
        if (!context.getCurrentTurnPlayerId().equals(action.playerId())) {
            context.setLastResult(GameActionResult.failure("Not your turn"));
            return;
        }
        // Idempotent ack: if onEnter already transitioned to MAIN_PHASE this handler never runs.
        // On reconnection edge cases where the motor is still here, re-emit TURN_START.
        publishTurnStart(context, context.getCurrentTurnPlayerId());
        context.setLastResult(GameActionResult.success(List.of()));
    }

    @Override
    public String getName() {
        return "DRAW_PHASE";
    }

    private PlayerBoard validateContext(GameContext context) {
        if (context == null) {
            return null;
        }
        if (context.getCurrentTurnPlayerId() == null) {
            fail(context, "Current turn player is required");
            return null;
        }
        if (context.getBoard() == null) {
            fail(context, "Game board is required");
            return null;
        }

        try {
            PlayerBoard board = context.getPlayerBoard(context.getCurrentTurnPlayerId());
            if (board.getDeck() == null) {
                fail(context, "Active player deck is required");
                return null;
            }
            if (board.getHand() == null) {
                fail(context, "Active player hand is required");
                return null;
            }
            return board;
        } catch (IllegalArgumentException ex) {
            fail(context, ex.getMessage());
            return null;
        }
    }

    private void preparePokemonForTurn(List<InPlayPokemon> pokemonInPlay) {
        pokemonInPlay.forEach(pokemon -> {
            pokemon.setTurnsInPlay(pokemon.getTurnsInPlay() + 1);
            pokemon.setEvolvedThisTurn(false);
            pokemon.getAbilitiesUsedThisTurn().clear();
        });
    }

    private void publishTurnStart(GameContext context, Long playerId) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(TURN_START)
            .gameId(context.getGameId())
            .payload(Map.of("playerId", playerId, "turnNumber", context.getTurnNumber()))
            .build());
    }

    private void publishCardDrawn(GameContext context, Long playerId, String cardId, int deckRemaining) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(CARD_DRAWN)
            .gameId(context.getGameId())
            .payload(Map.of("playerId", playerId, "cardId", cardId, "deckRemaining", deckRemaining))
            .privateEvent(true)
            .privateTargetUserId(playerId)
            .build());
    }

    private void fail(GameContext context, String message) {
        context.setLastResult(GameActionResult.failure(message));
    }
}
