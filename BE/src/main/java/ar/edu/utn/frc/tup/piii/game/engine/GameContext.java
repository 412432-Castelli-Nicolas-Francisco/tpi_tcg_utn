package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingBenchDamage;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingSwitchRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import ar.edu.utn.frc.tup.piii.game.engine.state.GameState;
import ar.edu.utn.frc.tup.piii.game.engine.state.PendingMulliganReveal;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupSubPhase;
import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameContext {

    private Long gameId;

    @JsonIgnore
    private RandomizerPort randomizer;

    /**
     * Pre-built AttackPipeline wired with the real AttackEffectRepositoryPort.
     * Set by GameEngine on context initialize/rehydrate. States that need to construct
     * an AttackPhaseState (MainPhaseState, AttackPhaseState fallback) should prefer
     * this instance over building a NoOp-backed pipeline locally.
     */
    @JsonIgnore
    private AttackPipeline attackPipeline;

    @JsonIgnore
    private GameState currentState;

    /** State name persisted in snapshot for reconstruction after load. Updated by transitionTo(). */
    private String currentStateName;
    private GameBoard board;
    private Long player1Id;
    private Long player2Id;
    private String matchType;
    private String botPersonality;
    private String botDifficulty;
    private Long currentTurnPlayerId;
    private int turnNumber;
    private boolean firstTurn;
    private boolean firstTurnAttackBlocked;
    private Long coinFlipWinnerId;
    private boolean energyAttachedThisTurn;
    private boolean supporterPlayedThisTurn;
    private boolean retreatedThisTurn;
    private boolean awaitingReplacement;
    private Long awaitingReplacementPlayerId;
    private boolean awaitingPrize;
    private Long awaitingPrizePlayerId;
    private int pendingPrizesCount;
    @Builder.Default
    private Map<Long, Integer> pendingPrizesByPlayerId = new LinkedHashMap<>();
    /**
     * Set when a KO'd player owes an active-replacement but the prize-take that may end the
     * game hasn't resolved yet. Resolved (replacement requested or discarded) once the
     * prize-taking player's win condition is checked, so "You Win" can't race "select active".
     */
    private Long pendingReplacementPlayerId;
    @Builder.Default
    private List<Long> pendingReplacementPlayerIds = new ArrayList<>();

    /**
     * Set while a bench-spread attack is paused waiting for the attacker to pick
     * targets. The active-target damage has already been applied; the rest of
     * the attack pipeline (post-damage effects, KO check) only runs once the
     * SELECT_BENCH_TARGETS action lands.
     */
    private boolean awaitingBenchSelection;
    private Long awaitingBenchSelectionPlayerId;
    private PendingBenchDamage pendingBenchDamage;

    /**
     * Set while a "attach Energy from discard" attack (Seafaring) is paused
     * waiting for the attacker to distribute the rolled energies onto bench
     * Pokémon. The pipeline has flipped coins, pre-selected discard cards, and
     * stops before finishing the attack; SELECT_ATTACH_TARGETS reads
     * pendingDiscardEnergyAttach to perform the attachments and resume.
     */
    private boolean awaitingAttachSelection;
    private Long awaitingAttachSelectionPlayerId;
    private ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach pendingDiscardEnergyAttach;

    /**
     * Set while Y Cyclone waits for the attacker to choose one attached Energy
     * card and one Benched Pokemon. Damage has already been dealt, but knockout
     * resolution is paused until the mandatory move finishes.
     */
    private boolean awaitingEnergyMoveSelection;
    private Long awaitingEnergyMovePlayerId;
    private PendingEnergyMove pendingEnergyMove;

    /**
     * Set while an attack effect (Rapid Spin et al.) has queued one or more bench
     * switches that the players must resolve before the turn ends. Attack pipeline
     * pauses post-damage and AttackPhaseState refuses any non-CONCEDE action other
     * than SELECT_SWITCH_TARGET from the awaiting player. The queue is FIFO so the
     * attacker resolves first, the opponent second (per official TCG ordering).
     */
    private boolean awaitingSwitchSelection;
    private Long awaitingSwitchPlayerId;

    /**
     * Set while a "search your deck for a {type} Pokémon" attack (Illumise
     * Pheromotion) is paused waiting for the attacker to pick one card from the
     * deck snapshot. SELECT_DECK_SEARCH_TARGET reads pendingDeckSearch to move
     * the chosen card to the hand, reshuffle the deck, and resume.
     */
    private boolean awaitingDeckSearchSelection;
    private Long awaitingDeckSearchPlayerId;
    private ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch pendingDeckSearch;

    @Builder.Default
    private Deque<PendingSwitchRequest> pendingSwitches = new ArrayDeque<>();

    @Builder.Default
    private Map<String, Integer> paralyzedOnTurn = new HashMap<>();

    private boolean suddenDeath;
    private boolean finished;
    private Long winnerId;
    private Long loserId;
    private String endReason;

    /** Timestamp when the current turn's DRAW_PHASE started. Used by FE for the turn timer. */
    private Instant turnStartedAt;

    @Builder.Default
    private Map<String, Card> cardLookup = new HashMap<>();

    /** Derived from cardLookup — not serialized in snapshots; rebuilt on every context load. */
    @JsonIgnore
    @Builder.Default
    private Map<String, EnergyProfile> energyProfileLookup = new HashMap<>();

    @Builder.Default
    private Set<Long> setupConfirmedPlayerIds = new HashSet<>();

    @Builder.Default
    private Map<Long, Integer> mulliganCounts = new HashMap<>();

    /**
     * Sub-phase inside SETUP. Drives the mulligan-reveal handshake:
     * INITIAL_DRAW → AWAITING_CLIENT_READY → MULLIGAN_REVEAL_PENDING (zero or more times) → PLACEMENT.
     * Null is treated as INITIAL_DRAW for backwards-compatible snapshots.
     */
    private SetupSubPhase setupSubPhase;

    /**
     * Players who have sent CLIENT_READY for the current AWAITING_CLIENT_READY round.
     * Cleared at the start of each new round. When both players are present,
     * SetupState emits MULLIGAN_REVEAL and transitions to MULLIGAN_REVEAL_PENDING.
     */
    @Builder.Default
    private Set<Long> clientReadyPlayerIds = new HashSet<>();

    /**
     * Per-player pending mulligan reveal (keyed by the player whose hand is
     * being revealed). Populated while setupSubPhase == MULLIGAN_REVEAL_PENDING;
     * cleared after the corresponding redraw runs.
     */
    @Builder.Default
    private Map<Long, PendingMulliganReveal> pendingMulliganReveals = new HashMap<>();

    /** XP earned from knocking out opposing Pokemon, accumulated per player. */
    @Builder.Default
    private Map<Long, Integer> koExperienceByPlayerId = new HashMap<>();

    @Builder.Default
    private Map<Long, Boolean> prizesPlacedByPlayerId = new HashMap<>();

    @Builder.Default
    private List<GameEvent> pendingEvents = new ArrayList<>();

    private GameActionResult lastResult;

    public void transitionTo(GameState newState) {
        if (currentState != null) {
            currentState.onExit(this);
        }
        this.currentState = newState;
        this.currentStateName = newState != null ? newState.getName() : null;
        if (newState != null) {
            newState.onEnter(this);
        }
    }

    public void handleAction(GameAction action) {
        if (currentState == null) {
            this.lastResult = GameActionResult.failure("No active state");
            return;
        }
        currentState.handleAction(this, action);
    }

    public void enqueueEvent(GameEvent event) {
        pendingEvents.add(event);
    }

    public void publishEvent(GameEvent event) {
        enqueueEvent(event);
    }

    public List<GameEvent> drainEvents() {
        List<GameEvent> drained = new ArrayList<>(pendingEvents);
        pendingEvents.clear();
        return drained;
    }

    public Long getOpponentId(Long playerId) {
        if (playerId != null && playerId.equals(player1Id)) {
            return player2Id;
        }
        if (playerId != null && playerId.equals(player2Id)) {
            return player1Id;
        }
        throw new IllegalArgumentException("Player is not part of this game");
    }

    public PlayerBoard getPlayerBoard(Long playerId) {
        return board.getBoard(playerId);
    }

    public PlayerBoard getOpponentBoard(Long playerId) {
        return board.getOpponentBoard(playerId);
    }

    public void queuePrizeTaking(Long playerId, int prizeCount) {
        if (playerId == null || prizeCount <= 0) {
            return;
        }
        if (!awaitingPrize) {
            awaitingPrize = true;
            awaitingPrizePlayerId = playerId;
            pendingPrizesCount = prizeCount;
            return;
        }
        if (playerId.equals(awaitingPrizePlayerId)) {
            pendingPrizesCount += prizeCount;
            return;
        }
        if (pendingPrizesByPlayerId == null) {
            pendingPrizesByPlayerId = new LinkedHashMap<>();
        }
        pendingPrizesByPlayerId.merge(playerId, prizeCount, (a, b) -> a + b);
    }

    public boolean activateNextPendingPrize() {
        if (pendingPrizesByPlayerId == null || pendingPrizesByPlayerId.isEmpty()) {
            awaitingPrize = false;
            awaitingPrizePlayerId = null;
            pendingPrizesCount = 0;
            return false;
        }
        Map.Entry<Long, Integer> next = pendingPrizesByPlayerId.entrySet().iterator().next();
        awaitingPrize = true;
        awaitingPrizePlayerId = next.getKey();
        pendingPrizesCount = next.getValue();
        pendingPrizesByPlayerId.remove(next.getKey());
        return true;
    }

    public void clearPendingPrizes() {
        awaitingPrize = false;
        awaitingPrizePlayerId = null;
        pendingPrizesCount = 0;
        if (pendingPrizesByPlayerId != null) {
            pendingPrizesByPlayerId.clear();
        }
    }

    public void queuePendingReplacement(Long playerId) {
        if (playerId == null) {
            return;
        }
        if (pendingReplacementPlayerIds == null) {
            pendingReplacementPlayerIds = new ArrayList<>();
        }
        if (playerId.equals(awaitingReplacementPlayerId)
            || playerId.equals(pendingReplacementPlayerId)
            || pendingReplacementPlayerIds.contains(playerId)) {
            return;
        }
        pendingReplacementPlayerIds.add(playerId);
    }

    public boolean activateNextPendingReplacement() {
        Long next = pollPendingReplacement();
        if (next == null) {
            awaitingReplacement = false;
            awaitingReplacementPlayerId = null;
            return false;
        }
        awaitingReplacement = true;
        awaitingReplacementPlayerId = next;
        return true;
    }

    public void clearPendingReplacements() {
        awaitingReplacement = false;
        awaitingReplacementPlayerId = null;
        pendingReplacementPlayerId = null;
        if (pendingReplacementPlayerIds != null) {
            pendingReplacementPlayerIds.clear();
        }
    }

    private Long pollPendingReplacement() {
        if (pendingReplacementPlayerIds != null && !pendingReplacementPlayerIds.isEmpty()) {
            return pendingReplacementPlayerIds.remove(0);
        }
        Long legacy = pendingReplacementPlayerId;
        pendingReplacementPlayerId = null;
        return legacy;
    }

    public void resetTurnFlags() {
        energyAttachedThisTurn = false;
        supporterPlayedThisTurn = false;
        retreatedThisTurn = false;
    }
}
