package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Set;

/**
 * Sanitized game state DTO returned by GameEngine.getState().
 * Hand, deck and prizes fields are nulled out per privacy rules before returning.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameStateDTO {

    private Long gameId;
    private String currentStateName;
    private Long currentTurnPlayerId;
    private int turnNumber;
    private boolean awaitingReplacement;
    private Long awaitingReplacementPlayerId;
    private boolean awaitingPrize;
    private Long awaitingPrizePlayerId;
    private boolean finished;
    private Long winnerId;
    private String matchType;
    private boolean firstTurnAttackBlocked;
    private Long coinFlipWinnerId;
    private Set<Long> setupConfirmedPlayerIds;
    private boolean energyAttachedThisTurn;
    private boolean supporterPlayedThisTurn;
    private boolean retreatedThisTurn;

    /** ISO-8601 instant when the current turn started (set in DRAW_PHASE). Null before first turn. */
    private Instant turnStartedAt;

    private PlayerStateDTO player1;
    private PlayerStateDTO player2;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlayerStateDTO {
        private Long userId;

        /** Null if viewer is the opponent — only own hand is visible. */
        private List<String> hand;
        private int handCount;

        /** Always null — deck order is never revealed. Only deckSize is sent. */
        private List<String> deck;
        private int deckSize;

        /** Always null — prize count only, not which cards. */
        private List<String> prizes;
        private int prizesCount;

        private InPlayPokemon active;
        private List<InPlayPokemon> bench;
        private List<String> discardPile;
    }

    /** Builds a fully populated (unsanitized) DTO from GameContext. */
    public static GameStateDTO fromContext(GameContext ctx) {
        PlayerStateDTO p1 = null;
        PlayerStateDTO p2 = null;

        if (ctx.getBoard() != null) {
            if (ctx.getPlayer1Id() != null) {
                p1 = fromBoard(ctx.getBoard().getBoard(ctx.getPlayer1Id()));
            }
            if (ctx.getPlayer2Id() != null) {
                p2 = fromBoard(ctx.getBoard().getBoard(ctx.getPlayer2Id()));
            }
        }

        return GameStateDTO.builder()
            .gameId(ctx.getGameId())
            .currentStateName(ctx.getCurrentStateName())
            .currentTurnPlayerId(ctx.getCurrentTurnPlayerId())
            .turnNumber(ctx.getTurnNumber())
            .awaitingReplacement(ctx.isAwaitingReplacement())
            .awaitingReplacementPlayerId(ctx.getAwaitingReplacementPlayerId())
            .awaitingPrize(ctx.isAwaitingPrize())
            .awaitingPrizePlayerId(ctx.getAwaitingPrizePlayerId())
            .finished(ctx.isFinished())
            .winnerId(ctx.getWinnerId())
            .matchType(ctx.getMatchType())
            .firstTurnAttackBlocked(ctx.isFirstTurnAttackBlocked())
            .coinFlipWinnerId(ctx.getCoinFlipWinnerId())
            .setupConfirmedPlayerIds(ctx.getSetupConfirmedPlayerIds())
            .energyAttachedThisTurn(ctx.isEnergyAttachedThisTurn())
            .supporterPlayedThisTurn(ctx.isSupporterPlayedThisTurn())
            .retreatedThisTurn(ctx.isRetreatedThisTurn())
            .turnStartedAt(ctx.getTurnStartedAt())
            .player1(p1)
            .player2(p2)
            .build();
    }

    private static PlayerStateDTO fromBoard(PlayerBoard board) {
        if (board == null) return null;
        return PlayerStateDTO.builder()
            .userId(board.getUserId())
            .hand(board.getHand())
            .handCount(board.getHand().size())
            .deck(board.getDeck())
            .deckSize(board.getDeck().size())
            .prizes(board.getPrizes())
            .prizesCount(board.getPrizes().size())
            .active(board.getActive())
            .bench(board.getBench())
            .discardPile(board.getDiscardPile())
            .build();
    }
}
