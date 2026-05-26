package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupState;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class VictoryConditionChecker {

    private static final String GAME_OVER = "GAME_OVER";
    private static final String SUDDEN_DEATH_START = "SUDDEN_DEATH_START";
    private static final String PRIZES_SET = "PRIZES_SET";
    private static final String PRIZES = "PRIZES";
    private static final String DECK_EMPTY = "DECK_EMPTY";
    private static final String NO_POKEMON = "NO_POKEMON";

    public void checkPrizesWon(GameContext context, Long prizeTakerId) {
        if (context.isFinished()) {
            return;
        }

        PlayerBoard prizeTakerBoard = context.getPlayerBoard(prizeTakerId);
        if (prizeTakerBoard.getPrizesCount() == 0) {
            declareWinner(context, prizeTakerId, PRIZES);
        }
    }

    public void checkDeckEmpty(GameContext context) {
        if (context.isFinished()) {
            return;
        }

        Long currentPlayerId = context.getCurrentTurnPlayerId();
        if (currentPlayerId == null) {
            return;
        }

        PlayerBoard currentPlayerBoard = context.getPlayerBoard(currentPlayerId);
        if (currentPlayerBoard.getDeck().isEmpty()) {
            declareLoser(context, currentPlayerId, DECK_EMPTY);
        }
    }

    public void checkNoPokemon(GameContext context, Long playerId) {
        if (context.isFinished()) {
            return;
        }

        if (hasNoPokemonInPlay(context.getPlayerBoard(playerId))) {
            declareLoser(context, playerId, NO_POKEMON);
        }
    }

    public void checkAllConditions(GameContext context) {
        if (context.isFinished()) {
            return;
        }

        List<String> player1Losses = collectLosingReasons(context, context.getPlayer1Id());
        List<String> player2Losses = collectLosingReasons(context, context.getPlayer2Id());

        boolean player1Loses = !player1Losses.isEmpty();
        boolean player2Loses = !player2Losses.isEmpty();

        if (player1Loses && player2Loses) {
            if (player1Losses.size() == player2Losses.size()) {
                initiateSuddenDeath(context);
                return;
            }
            if (player1Losses.size() > player2Losses.size()) {
                declareWinner(context, context.getPlayer2Id(), player1Losses.get(0));
                return;
            }
            declareWinner(context, context.getPlayer1Id(), player2Losses.get(0));
            return;
        }

        if (player1Loses) {
            declareWinner(context, context.getPlayer2Id(), player1Losses.get(0));
            return;
        }

        if (player2Loses) {
            declareWinner(context, context.getPlayer1Id(), player2Losses.get(0));
        }
    }

    public void declareWinner(GameContext context, Long winnerId, String reason) {
        Long loserId = context.getOpponentId(winnerId);
        context.setFinished(true);
        context.setWinnerId(winnerId);
        context.setLoserId(loserId);
        context.setEndReason(reason);
        context.enqueueEvent(GameEvent.builder()
            .eventType(GAME_OVER)
            .gameId(context.getGameId())
            .payload(Map.of(
                "winnerId", winnerId,
                "loserId", loserId,
                "reason", reason
            ))
            .build());
    }

    public void initiateSuddenDeath(GameContext context) {
        context.setSuddenDeath(true);
        context.setFinished(false);
        context.setWinnerId(null);
        context.setLoserId(null);
        context.setEndReason(null);

        context.enqueueEvent(GameEvent.builder()
            .eventType(SUDDEN_DEATH_START)
            .gameId(context.getGameId())
            .payload(Map.of())
            .build());

        setSuddenDeathPrizeCount(context, context.getPlayer1Id());
        setSuddenDeathPrizeCount(context, context.getPlayer2Id());
        context.transitionTo(new SetupState());
    }

    private void declareLoser(GameContext context, Long loserId, String reason) {
        declareWinner(context, context.getOpponentId(loserId), reason);
    }

    private List<String> collectLosingReasons(GameContext context, Long playerId) {
        List<String> reasons = new ArrayList<>();
        if (playerId == null) {
            return reasons;
        }

        PlayerBoard playerBoard = context.getPlayerBoard(playerId);
        PlayerBoard opponentBoard = context.getOpponentBoard(playerId);

        if (opponentBoard.getPrizesCount() == 0) {
            reasons.add(PRIZES);
        }
        if (playerId.equals(context.getCurrentTurnPlayerId()) && playerBoard.getDeck().isEmpty()) {
            reasons.add(DECK_EMPTY);
        }
        if (hasNoPokemonInPlay(playerBoard)) {
            reasons.add(NO_POKEMON);
        }
        return reasons;
    }

    private boolean hasNoPokemonInPlay(PlayerBoard board) {
        return board.getActive() == null && board.getBench().isEmpty();
    }

    private void setSuddenDeathPrizeCount(GameContext context, Long playerId) {
        PlayerBoard board = context.getPlayerBoard(playerId);
        board.setPrizesCount(1);
        context.enqueueEvent(GameEvent.builder()
            .eventType(PRIZES_SET)
            .gameId(context.getGameId())
            .payload(Map.of("playerId", playerId, "count", 1))
            .build());
    }
}
