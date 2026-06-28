package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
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
    /**
     * True while a Rapid-Spin-style attack effect has queued one or more bench
     * switches that must be resolved before END_TURN can fire. FE uses this on
     * reconnect/STATE_SYNC to re-show the switch prompt overlay.
     */
    private boolean awaitingSwitchSelection;
    private Long awaitingSwitchPlayerId;
    private boolean awaitingEnergyMoveSelection;
    private Long awaitingEnergyMovePlayerId;
    private PendingEnergyMove pendingEnergyMove;
    private boolean awaitingAttachSelection;
    private Long awaitingAttachSelectionPlayerId;
    private PendingDiscardEnergyAttach pendingDiscardEnergyAttach;
    /**
     * True while Illumise Pheromotion-style attacks are waiting for the owner to
     * pick a card from their deck. Included in STATE_SYNC so reconnects or missed
     * private events can rebuild the deck-search modal.
     */
    private boolean awaitingDeckSearchSelection;
    private Long awaitingDeckSearchPlayerId;
    private PendingDeckSearch pendingDeckSearch;
    private boolean finished;
    private Long winnerId;
    /**
     * Reason the game ended (e.g. CONCEDE, prize-out, no-Pokémon). Mirrors the
     * GAME_OVER event payload so a client that reconnects to an already-finished
     * match — or one that missed the live GAME_OVER event in a wire race — can
     * rebuild the winner modal straight from the state, without depending on the
     * timing of the live event. Null while the game is in progress.
     */
    private String endReason;
    private String matchType;
    private String botPersonality;
    private boolean firstTurnAttackBlocked;
    private Long coinFlipWinnerId;
    private Set<Long> setupConfirmedPlayerIds;
    /**
     * Current sub-phase within SETUP (INITIAL_DRAW / AWAITING_CLIENT_READY /
     * MULLIGAN_REVEAL_PENDING / PLACEMENT). Exposed so the FE knows when to
     * send CLIENT_READY after the deal ceremony.
     */
    private String setupSubPhase;
    /**
     * Per-player count of redraws during SETUP. Persisted so clients that
     * connect after the live MULLIGAN events were emitted can still replay
     * the ceremony from the snapshot (turnNumber=0 gate on the FE).
     */
    private Map<Long, Integer> mulliganCounts;
    private boolean energyAttachedThisTurn;
    private boolean supporterPlayedThisTurn;
    private boolean retreatedThisTurn;

    /**
     * Reveals pending while setupSubPhase == MULLIGAN_REVEAL_PENDING. Populated
     * so clients that reconnect mid-reveal can rebuild modal/overlay using the
     * original server deadline (no timer restart on reconnect). handCards is
     * nulled for the viewer who is the mulligan player (they already see their
     * hand in player1/player2.hand); opponent sees the full card list.
     */
    private List<PendingMulliganRevealDTO> pendingMulliganReveals;

    /** ISO-8601 instant when the current turn started (set in DRAW_PHASE). Null before first turn. */
    private Instant turnStartedAt;
    /** ISO-8601 instant when the current player's turn/action window times out. */
    private Instant turnTimeoutAt;
    /** Turn timeout duration in seconds. Exposed so clients do not hardcode it. */
    private int turnLimitSeconds;
    /** ISO-8601 instant when the visible per-turn clock expires. */
    private Instant turnActionDeadlineAt;
    /** Visible per-turn clock duration in seconds. */
    private int turnActionLimitSeconds;
    /** Consecutive timeout counters by player id for this match. */
    private Map<Long, Integer> consecutiveTimeouts;
    /** Consecutive timeouts required before the player loses by timeout. */
    private int consecutiveTimeoutLimit;

    private String activeStadiumCardId;
    private Long activeStadiumOwnerId;

    private PlayerStateDTO player1;
    private PlayerStateDTO player2;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PendingMulliganRevealDTO {
        private String revealId;
        private Long playerId;
        private int mulliganCount;
        /** Null when the viewer is the player who mulliganed (they already see their own hand). */
        private List<String> handCards;
        private long deadlineEpochMs;
    }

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

        /** Rich summaries of energies on the active Pokemon; computed from energyProfileLookup. */
        private List<AttachedEnergySummary> activeEnergySummaries;

        /** Rich energy summaries for each benched Pokemon, keyed by Pokemon instance id. */
        private Map<String, List<AttachedEnergySummary>> benchEnergySummaries;

        /**
         * Card IDs in this player's hand that cannot be played right now because
         * they would have no effect (TCG rule: "you can't play a Trainer that has no effect").
         * Only populated for the viewer's own board; null for the opponent.
         */
        private Set<String> unplayableItemCardIds;
    }

    /** Builds a fully populated (unsanitized) DTO from GameContext. */
    public static GameStateDTO fromContext(GameContext ctx) {
        PlayerStateDTO p1 = null;
        PlayerStateDTO p2 = null;
        Map<String, EnergyProfile> profiles = ctx.getEnergyProfileLookup();

        List<PendingMulliganRevealDTO> pendingReveals = null;
        if (ctx.getPendingMulliganReveals() != null && !ctx.getPendingMulliganReveals().isEmpty()) {
            pendingReveals = ctx.getPendingMulliganReveals().values().stream()
                .map(r -> PendingMulliganRevealDTO.builder()
                    .revealId(r.getRevealId())
                    .playerId(r.getPlayerId())
                    .mulliganCount(r.getMulliganCount())
                    .handCards(new ArrayList<>(r.getHandCards()))
                    .deadlineEpochMs(r.getDeadlineEpochMs())
                    .build())
                .toList();
        }

        if (ctx.getBoard() != null) {
            if (ctx.getPlayer1Id() != null) {
                p1 = fromBoard(ctx.getBoard().getBoard(ctx.getPlayer1Id()), profiles, ctx.getCardLookup());
            }
            if (ctx.getPlayer2Id() != null) {
                p2 = fromBoard(ctx.getBoard().getBoard(ctx.getPlayer2Id()), profiles, ctx.getCardLookup());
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
            .awaitingSwitchSelection(ctx.isAwaitingSwitchSelection())
            .awaitingSwitchPlayerId(ctx.getAwaitingSwitchPlayerId())
            .awaitingEnergyMoveSelection(ctx.isAwaitingEnergyMoveSelection())
            .awaitingEnergyMovePlayerId(ctx.getAwaitingEnergyMovePlayerId())
            .pendingEnergyMove(ctx.getPendingEnergyMove())
            .awaitingAttachSelection(ctx.isAwaitingAttachSelection())
            .awaitingAttachSelectionPlayerId(ctx.getAwaitingAttachSelectionPlayerId())
            .pendingDiscardEnergyAttach(ctx.getPendingDiscardEnergyAttach())
            .awaitingDeckSearchSelection(ctx.isAwaitingDeckSearchSelection())
            .awaitingDeckSearchPlayerId(ctx.getAwaitingDeckSearchPlayerId())
            .pendingDeckSearch(ctx.getPendingDeckSearch())
            .finished(ctx.isFinished())
            .winnerId(ctx.getWinnerId())
            .endReason(ctx.getEndReason())
            .matchType(ctx.getMatchType())
            .botPersonality(ctx.getBotPersonality())
            .firstTurnAttackBlocked(ctx.isFirstTurnAttackBlocked())
            .coinFlipWinnerId(ctx.getCoinFlipWinnerId())
            .setupConfirmedPlayerIds(ctx.getSetupConfirmedPlayerIds())
            .setupSubPhase(ctx.getSetupSubPhase() != null ? ctx.getSetupSubPhase().name() : null)
            .mulliganCounts(ctx.getMulliganCounts())
            .energyAttachedThisTurn(ctx.isEnergyAttachedThisTurn())
            .supporterPlayedThisTurn(ctx.isSupporterPlayedThisTurn())
            .retreatedThisTurn(ctx.isRetreatedThisTurn())
            .turnStartedAt(ctx.getTurnStartedAt())
            .activeStadiumCardId(ctx.getBoard() != null ? ctx.getBoard().getActiveStadiumCardId() : null)
            .activeStadiumOwnerId(ctx.getBoard() != null ? ctx.getBoard().getActiveStadiumOwnerId() : null)
            .pendingMulliganReveals(pendingReveals)
            .player1(p1)
            .player2(p2)
            .build();
    }

    private static PlayerStateDTO fromBoard(
            PlayerBoard board,
            Map<String, EnergyProfile> profiles,
            Map<String, ar.edu.utn.frc.tup.piii.cards.entity.Card> cardLookup) {
        return fromBoard(board, profiles, cardLookup, null);
    }

    static PlayerStateDTO fromBoard(
            PlayerBoard board,
            Map<String, EnergyProfile> profiles,
            Map<String, ar.edu.utn.frc.tup.piii.cards.entity.Card> cardLookup,
            Set<String> unplayableItemCardIds) {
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
            .activeEnergySummaries(buildSummaries(board.getActive(), profiles, cardLookup))
            .benchEnergySummaries(buildBenchSummaries(board.getBench(), profiles, cardLookup))
            .unplayableItemCardIds(unplayableItemCardIds)
            .build();
    }

    private static Map<String, List<AttachedEnergySummary>> buildBenchSummaries(
            List<InPlayPokemon> bench,
            Map<String, EnergyProfile> profiles,
            Map<String, ar.edu.utn.frc.tup.piii.cards.entity.Card> cardLookup) {
        if (bench == null || bench.isEmpty()) {
            return Map.of();
        }
        return bench.stream()
            .filter(pokemon -> pokemon != null && pokemon.getInstanceId() != null)
            .collect(java.util.stream.Collectors.toMap(
                InPlayPokemon::getInstanceId,
                pokemon -> buildSummaries(pokemon, profiles, cardLookup),
                (first, ignored) -> first,
                java.util.LinkedHashMap::new));
    }

    private static List<AttachedEnergySummary> buildSummaries(
            InPlayPokemon pokemon,
            Map<String, EnergyProfile> profiles,
            Map<String, ar.edu.utn.frc.tup.piii.cards.entity.Card> cardLookup) {
        if (pokemon == null || pokemon.getAttachedEnergies() == null) {
            return List.of();
        }
        List<AttachedEnergySummary> summaries = new ArrayList<>();
        for (String cardId : pokemon.getAttachedEnergies()) {
            EnergyProfile profile = profiles == null ? null : profiles.get(cardId);
            ar.edu.utn.frc.tup.piii.cards.entity.Card card =
                cardLookup == null ? null : cardLookup.get(cardId);
            String name = card != null ? card.getName() : cardId;
            if (profile != null) {
                summaries.add(new AttachedEnergySummary(
                    cardId, name, profile.kind().name(),
                    profile.provides(), profile.units(), profile.providesAny()));
            } else {
                summaries.add(new AttachedEnergySummary(
                    cardId, name, "UNKNOWN", List.of(), 1, false));
            }
        }
        return summaries;
    }
}
