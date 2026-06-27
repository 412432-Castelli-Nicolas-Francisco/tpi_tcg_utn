package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.List;
import java.util.Map;

public class AwaitFirstPlayerChoiceState extends AbstractEmptyState {

    @Override
    public String getName() {
        return "AWAIT_FIRST_PLAYER_CHOICE";
    }

    @Override
    public void handleAction(GameContext context, GameAction action) {
        if (action.type() != ActionType.CHOOSE_FIRST_PLAYER) {
            context.setLastResult(GameActionResult.failure("Expected CHOOSE_FIRST_PLAYER action"));
            return;
        }
        if (!context.getCoinFlipWinnerId().equals(action.playerId())) {
            context.setLastResult(GameActionResult.failure("Only the coin flip winner can choose who goes first"));
            return;
        }

        boolean goesFirst = Boolean.TRUE.equals(action.extra() != null ? action.extra().get("goesFirst") : null);
        Long firstPlayerId = goesFirst
            ? context.getCoinFlipWinnerId()
            : context.getOpponentId(context.getCoinFlipWinnerId());

        context.setCurrentTurnPlayerId(firstPlayerId);
        context.setTurnNumber(0);
        context.setFirstTurn(true);
        context.setFirstTurnAttackBlocked(true);

        PlayerBoard p1Board = context.getPlayerBoard(context.getPlayer1Id());
        PlayerBoard p2Board = context.getPlayerBoard(context.getPlayer2Id());
        context.enqueueEvent(GameEvent.builder()
            .eventType("GAME_START")
            .gameId(context.getGameId())
            .payload(Map.of(
                "players", List.of(context.getPlayer1Id(), context.getPlayer2Id()),
                "deckSizes", Map.of(
                    context.getPlayer1Id(), p1Board.getDeck().size(),
                    context.getPlayer2Id(), p2Board.getDeck().size()
                ),
                "firstPlayerId", firstPlayerId
            ))
            .build());

        context.setLastResult(GameActionResult.success(List.of()));
        context.transitionTo(new DrawPhaseState());
    }
}
