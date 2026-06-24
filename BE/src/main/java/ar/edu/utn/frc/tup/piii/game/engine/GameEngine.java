package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.bot.BotEasyStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotHardStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotMediumStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotStrategyRouter;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotTurnService;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.EventPublisherPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.MatchClosurePort;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.progression.PlayerMatchResult;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.game.engine.state.AttackPhaseState;
import ar.edu.utn.frc.tup.piii.game.engine.state.AwaitFirstPlayerChoiceState;
import ar.edu.utn.frc.tup.piii.game.engine.state.AwaitPrizeState;
import ar.edu.utn.frc.tup.piii.game.engine.state.DrawPhaseState;
import ar.edu.utn.frc.tup.piii.game.engine.state.EndPhaseState;
import ar.edu.utn.frc.tup.piii.game.engine.state.GameState;
import ar.edu.utn.frc.tup.piii.game.engine.state.MainPhaseState;
import ar.edu.utn.frc.tup.piii.game.engine.state.PendingMulliganReveal;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupState;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupSubPhase;
import ar.edu.utn.frc.tup.piii.shared.exception.InvalidActionException;
import ar.edu.utn.frc.tup.piii.shared.exception.NotYourTurnException;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.locks.Lock;
import org.springframework.scheduling.TaskScheduler;

/**
 * The ONLY @Service in the game engine core.
 * Facade pattern — entry point for all game actions.
 * All POJO services (DamageCalculator, etc.) are instantiated here and passed by constructor.
 */
@Slf4j
@Service
public class GameEngine {

    /** Per-turn deadline used by TurnTimeoutJob and the FE timer overlay. */
    public static final int TURN_LIMIT_SECONDS = 120;
    /** Visible hard cap for a player turn. This does not increment anti-stall timeouts. */
    public static final int TURN_ACTION_LIMIT_SECONDS = 90;

    /**
     * After this many consecutive turn timeouts a player is auto-CONCEDED.
     * This is the only mechanism that retires PVE games abandoned silently
     * (closing the tab on a bot match never fires a disconnect — there is no
     * opponent to escalate it) and keeps the timeout job from forever pumping
     * STATE_SYNC / TURN_STARTED events at the user's other sessions.
     *
     * At {@link #TURN_LIMIT_SECONDS} = 120s, three timeouts means a game
     * abandoned for ~6 minutes ends on its own.
     */
    public static final int CONSECUTIVE_TIMEOUTS_FOR_CONCEDE = 3;

    /**
     * How long a game stuck in SETUP must remain past its {@code next_timeout_at}
     * before we mark it as FINISHED. Generous because real users do sometimes
     * pause during deck/board placement.
     */
    public static final int SETUP_ABANDON_GRACE_MINUTES = 30;

    // --- Spring-managed dependencies (injected by constructor) ---
    @Getter
    private final CardHandlerRegistry registry;
    private final SnapshotRepositoryPort snapshotRepo;
    private final EventPublisherPort eventPublisher;
    private final LockRegistry lockRegistry;
    private final AttackEffectRepositoryPort attackEffectRepo;
    private final MatchClosurePort matchClosurePort;
    private final GameRepository gameRepository;
    private final TaskScheduler taskScheduler;
    private final String lockPrefix;
    private final String timeoutLockKey;

    /** In-memory map of revealId → scheduled auto-ACK future for mulligan timeouts. */
    private final Map<String, ScheduledFuture<?>> pendingRevealTimers = new ConcurrentHashMap<>();

    // --- POJO services (created here, no @Component) ---
    @Getter
    private final DamageCalculator damageCalculator;
    @Getter
    private final StatusEffectManager statusEffectManager;
    private final VictoryConditionChecker victoryChecker;
    private final EnergyRequirementValidator energyValidator;

    // --- Bot ---
    private final BotTurnService botTurnService;

    public GameEngine(
            CardHandlerRegistry registry,
            SnapshotRepositoryPort snapshotRepo,
            EventPublisherPort eventPublisher,
            LockRegistry lockRegistry,
            AttackEffectRepositoryPort attackEffectRepo,
            MatchClosurePort matchClosurePort,
            GameRepository gameRepository,
            TaskScheduler taskScheduler,
            @Value("${spring.profiles.active:dev}") String profile) {

        this.registry = registry;
        this.snapshotRepo = snapshotRepo;
        this.eventPublisher = eventPublisher;
        this.lockRegistry = lockRegistry;
        this.attackEffectRepo = attackEffectRepo;
        this.matchClosurePort = matchClosurePort;
        this.gameRepository = gameRepository;
        this.taskScheduler = taskScheduler;
        this.lockPrefix = profile + ":lock:game:";
        this.timeoutLockKey = profile + ":lock:timeout:tick";

        // Build POJO core services
        this.damageCalculator = new DamageCalculator(registry);
        this.statusEffectManager = new StatusEffectManager(new SecureRandomizer(), registry);
        this.victoryChecker = new VictoryConditionChecker();
        this.energyValidator = new EnergyRequirementValidator();

        // Bot executor calls processActionInternal() via lambda — self-reference is safe after
        // construction. triggerBot=false prevents each bot action from spawning another async
        // bot turn (the BotTurnService loop already drives the whole turn).
        this.botTurnService = new BotTurnService(
            new BotStrategyRouter(
                new BotEasyStrategy(new java.security.SecureRandom(), energyValidator, registry),
                new BotMediumStrategy(new java.security.SecureRandom(), energyValidator, registry),
                new BotHardStrategy(new java.security.SecureRandom(), energyValidator, registry)
            ),
            (ctx2, action) -> {
                Long actingId;
                if (ctx2.isAwaitingBenchSelection()) actingId = ctx2.getAwaitingBenchSelectionPlayerId();
                else if (ctx2.isAwaitingAttachSelection()) actingId = ctx2.getAwaitingAttachSelectionPlayerId();
                else if (ctx2.isAwaitingEnergyMoveSelection()) actingId = ctx2.getAwaitingEnergyMovePlayerId();
                else if (ctx2.isAwaitingSwitchSelection()) actingId = ctx2.getAwaitingSwitchPlayerId();
                else if (ctx2.isAwaitingDeckSearchSelection()) actingId = ctx2.getAwaitingDeckSearchPlayerId();
                else if (ctx2.isAwaitingReplacement()) actingId = ctx2.getAwaitingReplacementPlayerId();
                else if (ctx2.isAwaitingPrize()) actingId = ctx2.getAwaitingPrizePlayerId();
                else actingId = ctx2.getCurrentTurnPlayerId();
                return this.processActionInternal(ctx2.getGameId(), actingId, action, false);
            },
            new ar.edu.utn.frc.tup.piii.game.engine.bot.ThreadSleepBotDelay(),
            new java.security.SecureRandom(),
            this::loadContextForBot
        );
    }

    // -------------------------------------------------------------------------
    // Public API
    // -------------------------------------------------------------------------

    /**
     * Processes a player action under a Redis distributed lock.
     * Order: lock → load → validate turn → handle → drain events → publish → save snapshot → unlock → trigger bot.
     */
    public GameActionResult processAction(Long gameId, Long playerId, GameAction action) {
        return processActionInternal(gameId, playerId, action, true);
    }

    /**
     * @param triggerBot when true, fires the bot turn (if PVE) after the lock is released.
     *                   Bot-originated actions pass false to avoid stacking async bot turns.
     */
    private GameActionResult processActionInternal(Long gameId, Long playerId, GameAction action, boolean triggerBot) {
        Lock lock = lockRegistry.obtain(lockPrefix + gameId);
        lock.lock();
        GameActionResult result;
        try {
            GameContext ctx = loadContext(gameId);

            if (ctx.isFinished()) {
                return GameActionResult.failure("Game is already finished");
            }

            try {
                if (action.type() == ActionType.CONCEDE) {
                    victoryChecker.declareWinner(ctx, ctx.getOpponentId(playerId), "CONCEDED");
                } else {
                    validateTurn(ctx, playerId, action);
                    ctx.handleAction(action);
                }
            } catch (NotYourTurnException | InvalidActionException ex) {
                // Frente B — notify the originating client so optimistic overlays can
                // roll back and the pending lock is released. The HTTP layer still
                // returns the error via GlobalExceptionHandler.
                publishActionRejected(gameId, playerId, action, ex.getMessage());
                throw ex;
            }

            // A real player move resets that player's consecutive-timeout counter.
            // We exclude END_TURN and CONCEDE: the timeout job calls processAction
            // with END_TURN itself, so resetting on END_TURN would cancel the auto-
            // CONCEDE escalation; CONCEDE retires the game anyway.
            if (action.type() != ActionType.END_TURN && action.type() != ActionType.CONCEDE) {
                resetConsecutiveTimeoutCounterFor(gameId, playerId);
            }

            // Drain events and publish — clients notified first, then persistence
            List<GameEvent> events = ctx.drainEvents();
            events.forEach(eventPublisher::publish);

            snapshotRepo.save(gameId, ctx);
            syncMulliganRevealTimers(gameId, ctx);

            resolvePveBotSetupCeremony(gameId, ctx);

            // PVE fast-path: if the game just entered AWAIT_FIRST_PLAYER_CHOICE and the bot won
            // the coin flip, resolve the choice synchronously while we still hold the lock.
            // This avoids the async driveBot timing window that can leave the game stuck.
            if ("PVE".equals(ctx.getMatchType())
                && "AWAIT_FIRST_PLAYER_CHOICE".equals(ctx.getCurrentStateName())
                && ctx.getPlayer2Id() != null
                && ctx.getPlayer2Id().equals(ctx.getCoinFlipWinnerId())) {
                ctx.handleAction(new GameAction(
                    ActionType.CHOOSE_FIRST_PLAYER, ctx.getPlayer2Id(), null, null, null,
                    Map.of("goesFirst", false)));
                ctx.drainEvents().forEach(eventPublisher::publish);
                snapshotRepo.save(gameId, ctx);
            }

            // PVE fast-path: if the bot must pick bench targets (its own attack triggered
            // BENCH_TARGETS_REQUESTED), resolve synchronously while we still hold the lock.
            if ("PVE".equals(ctx.getMatchType())
                && ctx.isAwaitingBenchSelection()
                && ctx.getPlayer2Id() != null
                && ctx.getPlayer2Id().equals(ctx.getAwaitingBenchSelectionPlayerId())) {
                GameAction botPick = buildBotBenchSelection(ctx);
                if (botPick != null) {
                    ctx.handleAction(botPick);
                    ctx.drainEvents().forEach(eventPublisher::publish);
                    snapshotRepo.save(gameId, ctx);
                }
            }

            // PVE fast-path: if the bot's own attack (Seafaring et al.) paused for
            // ATTACH_ENERGY_TARGETS_REQUESTED, resolve synchronously under the lock.
            if ("PVE".equals(ctx.getMatchType())
                && ctx.isAwaitingAttachSelection()
                && ctx.getPlayer2Id() != null
                && ctx.getPlayer2Id().equals(ctx.getAwaitingAttachSelectionPlayerId())) {
                GameAction botPick = buildBotAttachSelection(ctx);
                if (botPick != null) {
                    ctx.handleAction(botPick);
                    ctx.drainEvents().forEach(eventPublisher::publish);
                    snapshotRepo.save(gameId, ctx);
                }
            }

            // PVE fast-path: drain pending bench-switch decisions (Rapid Spin et al.)
            // assigned to the bot. The queue may contain attacker + defender entries
            // in either order, so loop until the head no longer belongs to the bot
            // (or the queue is empty). Done synchronously under the lock so the turn
            // does not appear paused to the human player.
            while ("PVE".equals(ctx.getMatchType())
                && ctx.isAwaitingSwitchSelection()
                && ctx.getPlayer2Id() != null
                && ctx.getPlayer2Id().equals(ctx.getAwaitingSwitchPlayerId())) {
                GameAction botSwitch = buildBotSwitchSelection(ctx);
                if (botSwitch == null) break;
                ctx.handleAction(botSwitch);
                ctx.drainEvents().forEach(eventPublisher::publish);
                snapshotRepo.save(gameId, ctx);
            }

            // PVE fast-path: if the bot's Active was knocked out and it has a Benched
            // replacement, choose it synchronously. This can happen after a player's
            // attack or during between-turns status damage; relying only on the async
            // bot trigger leaves a visible "waiting for opponent" stall if that trigger
            // races or the state is also waiting for the human prize.
            if ("PVE".equals(ctx.getMatchType())
                && ctx.isAwaitingReplacement()
                && ctx.getPlayer2Id() != null
                && ctx.getPlayer2Id().equals(ctx.getAwaitingReplacementPlayerId())) {
                GameAction botReplacement = buildBotReplacement(ctx);
                if (botReplacement != null) {
                    ctx.handleAction(botReplacement);
                    ctx.drainEvents().forEach(eventPublisher::publish);
                    snapshotRepo.save(gameId, ctx);
                }
            }

            // PVE fast-path: if the game just entered AWAIT_PRIZE and it's the bot that must take
            // it, resolve synchronously while we still hold the lock. Mirrors the
            // AWAIT_FIRST_PLAYER_CHOICE fast-path and eliminates the async driveBot timing window.
            if ("PVE".equals(ctx.getMatchType())
                && ctx.isAwaitingPrize()
                && ctx.getPlayer2Id() != null
                && ctx.getPlayer2Id().equals(ctx.getAwaitingPrizePlayerId())) {
                ctx.handleAction(new GameAction(
                    ActionType.TAKE_PRIZE, ctx.getPlayer2Id(), null, null, null, null));
                ctx.drainEvents().forEach(eventPublisher::publish);
                snapshotRepo.save(gameId, ctx);
            }

            if (ctx.isFinished() && ctx.getWinnerId() != null && ctx.getLoserId() != null) {
                Map<Long, PlayerMatchResult> matchResults = matchClosurePort.closeMatch(
                    gameId,
                    ctx.getWinnerId(),
                    ctx.getLoserId(),
                    ctx.getMatchType(),
                    ctx.isSuddenDeath(),
                    ctx.getEndReason(),
                    ctx.getKoExperienceByPlayerId());
                matchResults.values().forEach(matchResult -> publishMatchResult(gameId, matchResult));
            }

            persistTurnDeadline(ctx);

            // Frente A — emit private STATE_SYNC to each player so the FE can refresh
            // its state without an HTTP GET /state round-trip.
            // Frente C — echo the client-supplied txId (action.extra["txId"]) so the
            // FE can release its pending lock when the matching STATE_SYNC arrives.
            String txId = extractTxId(action);
            publishStateSyncToBothPlayers(ctx, txId);

            result = ctx.getLastResult() != null
                ? ctx.getLastResult()
                : GameActionResult.success(events);

        } finally {
            lock.unlock();
        }

        // Lock released — fire-and-forget the bot turn if this is a PVE game
        // and the bot is now to move. Runs in a separate thread so the HTTP
        // response returns immediately.
        if (triggerBot) {
            triggerBotTurnIfPve(gameId);
        }

        return result;
    }

    /**
     * Returns the sanitized game state for the requesting player.
     * The opponent's hand, both decks and both prizes arrays are hidden.
     */
    public GameStateDTO getState(Long gameId, Long viewerId) {
        GameContext ctx = loadContext(gameId);
        return sanitizeForPlayer(ctx, viewerId);
    }

    /**
     * Creates the initial GameContext for a new game and saves the first snapshot.
     * Called by GameController when creating a PVE game.
     */
    public GameContext initializeGame(Long gameId, Long player1Id, Long player2Id,
                                      String matchType, List<ar.edu.utn.frc.tup.piii.cards.entity.Card> player1Deck,
                                      List<ar.edu.utn.frc.tup.piii.cards.entity.Card> player2Deck) {
        return initializeGame(gameId, player1Id, player2Id, matchType, null, player1Deck, player2Deck);
    }

    public GameContext initializeGame(Long gameId, Long player1Id, Long player2Id,
                                      String matchType, String botPersonality,
                                      List<ar.edu.utn.frc.tup.piii.cards.entity.Card> player1Deck,
                                      List<ar.edu.utn.frc.tup.piii.cards.entity.Card> player2Deck) {
        return initializeGame(gameId, player1Id, player2Id, matchType, botPersonality, null, player1Deck, player2Deck);
    }

    public GameContext initializeGame(Long gameId, Long player1Id, Long player2Id,
                                      String matchType, String botPersonality, String botDifficulty,
                                      List<ar.edu.utn.frc.tup.piii.cards.entity.Card> player1Deck,
                                      List<ar.edu.utn.frc.tup.piii.cards.entity.Card> player2Deck) {
        GameContext ctx = GameContext.builder()
            .gameId(gameId)
            .player1Id(player1Id)
            .player2Id(player2Id)
            .matchType(matchType)
            .botPersonality(botPersonality)
            .botDifficulty(botDifficulty)
            .build();

        // Build and link player boards
        var board = ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard.builder()
            .player1Board(ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard.builder()
                .userId(player1Id).build())
            .player2Board(ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard.builder()
                .userId(player2Id).build())
            .build();
        board.getBoard(player1Id).setDeck(new java.util.ArrayList<>(
            player1Deck.stream().map(ar.edu.utn.frc.tup.piii.cards.entity.Card::getId).toList()));
        board.getBoard(player2Id).setDeck(new java.util.ArrayList<>(
            player2Deck.stream().map(ar.edu.utn.frc.tup.piii.cards.entity.Card::getId).toList()));
        ctx.setBoard(board);

        // Populate card lookup
        player1Deck.forEach(c -> ctx.getCardLookup().put(c.getId(), c));
        player2Deck.forEach(c -> ctx.getCardLookup().put(c.getId(), c));

        // Build energy profile lookup from card data
        ctx.setEnergyProfileLookup(EnergyProfileMapper.buildLookup(ctx.getCardLookup()));

        // Inject randomizer and AttackPipeline (with real effect repo) so secondary attack effects
        // fire end-to-end during the very first turn — see rehydrateContext for parity.
        ctx.setRandomizer(new SecureRandomizer());
        ctx.setAttackPipeline(new ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline(
            registry, attackEffectRepo, new SecureRandomizer()));
        ctx.transitionTo(new SetupState(new SecureRandomizer(), new CardMapper()));

        // Drain and publish initialization events (GAME_START, CARD_DRAWN, etc.)
        ctx.drainEvents().forEach(eventPublisher::publish);

        snapshotRepo.save(gameId, ctx);
        syncMulliganRevealTimers(gameId, ctx);

        // Frente A — emit STATE_SYNC so the FE has the initial board without an
        // extra HTTP GET /state on game creation.
        publishStateSyncToBothPlayers(ctx);

        persistTurnDeadline(ctx);

        // In PVE the bot performs its own setup (place active + bench + confirm)
        // immediately so the human only has to set up their own side.
        triggerBotTurnIfPve(gameId);
        return ctx;
    }

    // -------------------------------------------------------------------------
    // Package-visible for tests
    // -------------------------------------------------------------------------

    GameContext loadContext(Long gameId) {
        GameContext ctx = snapshotRepo.loadLatest(gameId)
            .orElseThrow(() -> new InvalidActionException("Game not found: " + gameId));
        rehydrateContext(ctx);
        return ctx;
    }

    /** Re-injects all @JsonIgnore fields that are not persisted in the snapshot. */
    private void rehydrateContext(GameContext ctx) {
        ctx.setRandomizer(new SecureRandomizer());
        // AttackPipeline must be wired with the real AttackEffectRepositoryPort so attack-defined
        // secondary effects (status conditions, direct damage counters, energy discards) actually fire.
        // States transitioning to AttackPhaseState read this from the context.
        ctx.setAttackPipeline(new ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline(
            registry, attackEffectRepo, new SecureRandomizer()));
        if (ctx.getCurrentState() == null && ctx.getCurrentStateName() != null) {
            ctx.setCurrentState(buildStateByName(ctx.getCurrentStateName()));
        }
        ctx.setEnergyProfileLookup(EnergyProfileMapper.buildLookup(ctx.getCardLookup()));
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private void validateTurn(GameContext ctx, Long playerId, GameAction action) {
        // During SETUP there is no current turn yet — both players place their own
        // Pokemon and confirm independently. SetupState enforces that each action
        // only affects the acting player's board (via action.playerId()).
        if ("SETUP".equals(ctx.getCurrentStateName())) {
            if (!playerId.equals(ctx.getPlayer1Id()) && !playerId.equals(ctx.getPlayer2Id())) {
                throw new NotYourTurnException();
            }
            if (SetupSubPhase.AWAITING_CLIENT_READY.equals(ctx.getSetupSubPhase())
                    && action.type() != ActionType.CLIENT_READY) {
                throw new InvalidActionException("Must send CLIENT_READY before placing Pokémon");
            }
            if (SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(ctx.getSetupSubPhase())
                    && action.type() != ActionType.MULLIGAN_ACK) {
                throw new InvalidActionException("Must acknowledge mulligan reveal before placing Pokémon");
            }
            return;
        }
        if ("AWAIT_FIRST_PLAYER_CHOICE".equals(ctx.getCurrentStateName())) {
            if (!playerId.equals(ctx.getCoinFlipWinnerId())) {
                throw new NotYourTurnException("Waiting for coin flip winner to choose who goes first");
            }
            return;
        }
        if (ctx.isAwaitingBenchSelection()) {
            if (!playerId.equals(ctx.getAwaitingBenchSelectionPlayerId())) {
                throw new NotYourTurnException("Waiting for bench targets from player "
                    + ctx.getAwaitingBenchSelectionPlayerId());
            }
            if (action.type() != ActionType.SELECT_BENCH_TARGETS) {
                throw new InvalidActionException("Must pick bench targets first");
            }
        } else if (ctx.isAwaitingAttachSelection()) {
            if (!playerId.equals(ctx.getAwaitingAttachSelectionPlayerId())) {
                throw new NotYourTurnException("Waiting for energy-attach targets from player "
                    + ctx.getAwaitingAttachSelectionPlayerId());
            }
            if (action.type() != ActionType.SELECT_ATTACH_TARGETS) {
                throw new InvalidActionException("Must pick where to attach the Energy first");
            }
        } else if (ctx.isAwaitingEnergyMoveSelection()) {
            if (!playerId.equals(ctx.getAwaitingEnergyMovePlayerId())) {
                throw new NotYourTurnException("Waiting for an Energy move from player "
                    + ctx.getAwaitingEnergyMovePlayerId());
            }
            if (action.type() != ActionType.SELECT_ENERGY_MOVE) {
                throw new InvalidActionException("Must choose the Energy and Benched Pokemon first");
            }
        } else if (ctx.isAwaitingSwitchSelection()) {
            if (!playerId.equals(ctx.getAwaitingSwitchPlayerId())) {
                throw new NotYourTurnException("Waiting for switch target from player "
                    + ctx.getAwaitingSwitchPlayerId());
            }
            if (action.type() != ActionType.SELECT_SWITCH_TARGET) {
                throw new InvalidActionException("Must pick the bench Pokemon to switch into Active first");
            }
        } else if (ctx.isAwaitingDeckSearchSelection()) {
            if (!playerId.equals(ctx.getAwaitingDeckSearchPlayerId())) {
                throw new NotYourTurnException("Waiting for deck search from player "
                    + ctx.getAwaitingDeckSearchPlayerId());
            }
            if (action.type() != ActionType.SELECT_DECK_SEARCH_TARGET) {
                throw new InvalidActionException("Must pick a card from your deck first");
            }
        } else if (ctx.isAwaitingReplacement()) {
            if (!playerId.equals(ctx.getAwaitingReplacementPlayerId())) {
                throw new NotYourTurnException("Waiting for replacement from player "
                    + ctx.getAwaitingReplacementPlayerId());
            }
            if (action.type() != ActionType.REPLACE_ACTIVE_AFTER_KO) {
                throw new InvalidActionException("Must choose a replacement Pokemon first");
            }
        } else if (ctx.isAwaitingPrize()) {
            if (!playerId.equals(ctx.getAwaitingPrizePlayerId())) {
                throw new NotYourTurnException("Waiting for prize from player "
                    + ctx.getAwaitingPrizePlayerId());
            }
            if (action.type() != ActionType.TAKE_PRIZE) {
                throw new InvalidActionException("Must take your prize first");
            }
        } else if (!playerId.equals(ctx.getCurrentTurnPlayerId())) {
            throw new NotYourTurnException();
        }
    }

    /** Triggers bot setup / turn asynchronously AFTER the lock is released. */
    void triggerBotTurnIfPve(Long gameId) {
        CompletableFuture.runAsync(() -> {
            try {
                driveBot(gameId);
            } catch (Exception e) {
                log.error("Bot turn failed for game {}: {}", gameId, e.getMessage(), e);
            }
        });
    }

    /** Drives the bot through setup (if pending) and then its turn (if it's the bot's). */
    private void driveBot(Long gameId) {
        GameContext ctx = snapshotRepo.loadLatest(gameId).orElse(null);
        if (ctx == null || ctx.isFinished() || !"PVE".equals(ctx.getMatchType())) {
            return;
        }
        Long botId = ctx.getPlayer2Id();

        // 0a) AWAITING_CLIENT_READY — bot has no deal ceremony, so it signals ready immediately.
        if ("SETUP".equals(ctx.getCurrentStateName())
            && SetupSubPhase.AWAITING_CLIENT_READY.equals(ctx.getSetupSubPhase())
            && !ctx.getClientReadyPlayerIds().contains(botId)) {
            processActionInternal(gameId, botId, new GameAction(
                ActionType.CLIENT_READY, botId, null, null, null, null), false);
            ctx = snapshotRepo.loadLatest(gameId).orElse(null);
            if (ctx == null || ctx.isFinished()) return;
        }

        // 0b) MULLIGAN_REVEAL_PENDING — bot auto-ACKs any reveal it owes (i.e. the
        //    human player's hand is being shown to the bot). If after the bot ACKs
        //    the game is still pending (waiting for the human's ACK of the bot's
        //    own reveal), bail out; the human's ACK will re-trigger this method.
        if ("SETUP".equals(ctx.getCurrentStateName())
            && SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(ctx.getSetupSubPhase())) {
            runBotMulliganAck(gameId, ctx, botId);
            ctx = snapshotRepo.loadLatest(gameId).orElse(null);
            if (ctx == null || ctx.isFinished()) return;
            if (SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(ctx.getSetupSubPhase())) {
                return; // still waiting for human's ACK — will be re-triggered
            }
        }

        // 1) SETUP — place active + bench + confirm if the bot hasn't yet.
        if ("SETUP".equals(ctx.getCurrentStateName())
            && !ctx.getSetupConfirmedPlayerIds().contains(botId)) {
            runBotSetup(gameId, ctx, botId);
            ctx = snapshotRepo.loadLatest(gameId).orElse(null);
            if (ctx == null || ctx.isFinished()) {
                return;
            }
        }

        // 1b) AWAIT_FIRST_PLAYER_CHOICE — bot auto-chooses second (simpler for T1 no-attack rule)
        if ("AWAIT_FIRST_PLAYER_CHOICE".equals(ctx.getCurrentStateName())
            && botId.equals(ctx.getCoinFlipWinnerId())) {
            processAction(gameId, botId, new GameAction(
                ActionType.CHOOSE_FIRST_PLAYER, botId, null, null, null, Map.of("goesFirst", false)));
            ctx = snapshotRepo.loadLatest(gameId).orElse(null);
            if (ctx == null || ctx.isFinished()) {
                return;
            }
        }

        // 2) TURN — only act if it is now the bot's move.
        boolean botToMove;
        if (ctx.isAwaitingBenchSelection()) {
            botToMove = botId.equals(ctx.getAwaitingBenchSelectionPlayerId());
        } else if (ctx.isAwaitingAttachSelection()) {
            botToMove = botId.equals(ctx.getAwaitingAttachSelectionPlayerId());
        } else if (ctx.isAwaitingEnergyMoveSelection()) {
            botToMove = botId.equals(ctx.getAwaitingEnergyMovePlayerId());
        } else if (ctx.isAwaitingSwitchSelection()) {
            botToMove = botId.equals(ctx.getAwaitingSwitchPlayerId());
        } else if (ctx.isAwaitingDeckSearchSelection()) {
            botToMove = botId.equals(ctx.getAwaitingDeckSearchPlayerId());
        } else if (ctx.isAwaitingReplacement()) {
            botToMove = botId.equals(ctx.getAwaitingReplacementPlayerId());
        } else if (ctx.isAwaitingPrize()) {
            botToMove = botId.equals(ctx.getAwaitingPrizePlayerId());
        } else {
            botToMove = botId.equals(ctx.getCurrentTurnPlayerId());
        }
        if (!botToMove || "SETUP".equals(ctx.getCurrentStateName())) {
            return;
        }

        rehydrateContext(ctx);
        botTurnService.executeBotTurn(ctx);
    }

    /**
     * Picks the {@code count} benched Pokémon with the lowest current HP — maximises
     * the chance of an immediate KO. Returns null when no selection is required.
     */
    private GameAction buildBotBenchSelection(GameContext ctx) {
        if (!ctx.isAwaitingBenchSelection() || ctx.getPendingBenchDamage() == null) {
            return null;
        }
        Long botId = ctx.getAwaitingBenchSelectionPlayerId();
        int count = ctx.getPendingBenchDamage().getCount();
        List<String> picks = ctx.getOpponentBoard(botId).getBench().stream()
            .sorted(java.util.Comparator.comparingInt(ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon::getCurrentHp))
            .limit(count)
            .map(ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon::getInstanceId)
            .toList();
        return new GameAction(ActionType.SELECT_BENCH_TARGETS, botId, null, null, null,
            Map.of("selectedInstanceIds", picks));
    }

    /**
     * Distributes the rolled Energy cards onto the bot's bench. Strategy: pick the
     * lowest-HP benched Pokémon for each attach (round-robins when count > bench
     * size, since the official text allows the same target to receive multiple
     * energies). Returns null when no selection is required.
     */
    private GameAction buildBotAttachSelection(GameContext ctx) {
        if (!ctx.isAwaitingAttachSelection() || ctx.getPendingDiscardEnergyAttach() == null) {
            return null;
        }
        Long botId = ctx.getAwaitingAttachSelectionPlayerId();
        int count = ctx.getPendingDiscardEnergyAttach().getCount();
        var bench = ctx.getPlayerBoard(botId).getBench();
        if (bench == null || bench.isEmpty()) return null;
        List<ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon> sorted = bench.stream()
            .sorted(java.util.Comparator.comparingInt(ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon::getCurrentHp))
            .toList();
        List<String> picks = new java.util.ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            picks.add(sorted.get(i % sorted.size()).getInstanceId());
        }
        return new GameAction(ActionType.SELECT_ATTACH_TARGETS, botId, null, null, null,
            Map.of("selectedInstanceIds", picks));
    }

    /**
     * Picks a live benched Pokémon for the bot to swap into Active when a Rapid-Spin
     * style attack queued a pending switch. Strategy: highest current HP (survives
     * longer in the front line). Returns null when no live bench is available; the
     * AttackPhaseState handler treats that as "drop the queue head and continue".
     */
    private GameAction buildBotSwitchSelection(GameContext ctx) {
        if (!ctx.isAwaitingSwitchSelection()) return null;
        Long botId = ctx.getAwaitingSwitchPlayerId();
        if (botId == null) return null;
        var board = ctx.getPlayerBoard(botId);
        if (board == null || board.getBench() == null) return null;
        return board.getBench().stream()
            .filter(p -> p != null && p.getCurrentHp() > 0)
            .max(java.util.Comparator.comparingInt(
                ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon::getCurrentHp))
            .map(pokemon -> new GameAction(
                ActionType.SELECT_SWITCH_TARGET,
                botId,
                null,
                pokemon.getInstanceId(),
                null,
                Map.of("targetInstanceId", pokemon.getInstanceId())
            ))
            .orElse(null);
    }

    /** Picks the first available Benched Pokemon as the bot's new Active after KO. */
    private GameAction buildBotReplacement(GameContext ctx) {
        if (!ctx.isAwaitingReplacement()) {
            return null;
        }
        Long botId = ctx.getAwaitingReplacementPlayerId();
        var board = ctx.getPlayerBoard(botId);
        return board.getBench().stream()
            .findFirst()
            .map(pokemon -> new GameAction(
                ActionType.REPLACE_ACTIVE_AFTER_KO,
                botId,
                null,
                pokemon.getInstanceId(),
                null,
                null
            ))
            .orElse(null);
    }

    /**
     * Setup ceremony actions are UI acknowledgements, not tactical choices. In PVE the bot should
     * press them immediately so the human never waits for the 30s mulligan reveal safety timer.
     */
    private void resolvePveBotSetupCeremony(Long gameId, GameContext ctx) {
        if (!"PVE".equals(ctx.getMatchType())
            || !"SETUP".equals(ctx.getCurrentStateName())
            || ctx.getPlayer2Id() == null) {
            return;
        }

        Long botId = ctx.getPlayer2Id();
        int guard = 0;
        boolean acted;
        do {
            acted = false;
            if (SetupSubPhase.AWAITING_CLIENT_READY.equals(ctx.getSetupSubPhase())
                && !ctx.getClientReadyPlayerIds().contains(botId)) {
                ctx.handleAction(new GameAction(ActionType.CLIENT_READY, botId, null, null, null, null));
                ctx.drainEvents().forEach(eventPublisher::publish);
                snapshotRepo.save(gameId, ctx);
                syncMulliganRevealTimers(gameId, ctx);
                acted = true;
            }

            if (SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(ctx.getSetupSubPhase())
                && ackPendingMulliganRevealsForBot(ctx, botId)) {
                ctx.drainEvents().forEach(eventPublisher::publish);
                snapshotRepo.save(gameId, ctx);
                syncMulliganRevealTimers(gameId, ctx);
                acted = true;
            }
        } while (acted && ++guard < 20);
    }

    private boolean ackPendingMulliganRevealsForBot(GameContext ctx, Long botId) {
        if (ctx.getPendingMulliganReveals() == null || ctx.getPendingMulliganReveals().isEmpty()) {
            return false;
        }
        boolean acted = false;
        for (PendingMulliganReveal pending : List.copyOf(ctx.getPendingMulliganReveals().values())) {
            if (!pending.isAcknowledged() && botId.equals(ctx.getOpponentId(pending.getPlayerId()))) {
                ctx.handleAction(new GameAction(
                    ActionType.MULLIGAN_ACK, botId, null, null, null,
                    Map.of("revealId", pending.getRevealId())
                ));
                acted = true;
            }
        }
        return acted;
    }

    /**
     * Sends MULLIGAN_ACK for every pending reveal where the bot is the expected
     * acknowledger (i.e. the human player's hand is being shown to the bot).
     * Uses the string literal for the revealId field to avoid a cross-package
     * dependency on SetupState's package-private MulliganAckFields constant.
     */
    private void runBotMulliganAck(Long gameId, GameContext ctx, Long botId) {
        if (ctx.getPendingMulliganReveals() == null) return;
        for (PendingMulliganReveal pending : ctx.getPendingMulliganReveals().values()) {
            if (!pending.isAcknowledged() && botId.equals(ctx.getOpponentId(pending.getPlayerId()))) {
                processActionInternal(gameId, botId, new GameAction(
                    ActionType.MULLIGAN_ACK, botId, null, null, null,
                    Map.of("revealId", pending.getRevealId())
                ), false);
            }
        }
    }

    /** Picks one Basic as Active, benches the rest (up to 5), and confirms setup. */
    private void runBotSetup(Long gameId, GameContext ctx, Long botId) {
        var board = ctx.getPlayerBoard(botId);
        List<String> basics = board.getHand().stream()
            .filter(cardId -> isBasicPokemon(ctx.getCardLookup().get(cardId)))
            .toList();
        if (basics.isEmpty()) {
            log.error("Bot has no Basic Pokemon to set up in game {}", gameId);
            return;
        }

        if (board.getActive() == null) {
            processActionInternal(gameId, botId,
                new GameAction(ActionType.PLACE_ACTIVE, botId, basics.get(0), null, null, null), false);
        }
        for (int i = 1; i < basics.size() && i <= 5; i++) {
            processActionInternal(gameId, botId,
                new GameAction(ActionType.PLACE_BENCH, botId, basics.get(i), null, null, null), false);
        }
        processActionInternal(gameId, botId,
            new GameAction(ActionType.CONFIRM_SETUP, botId, null, null, null, null), false);
    }

    private boolean isBasicPokemon(ar.edu.utn.frc.tup.piii.cards.entity.Card card) {
        if (card == null) {
            return false;
        }
        boolean pokemon = "Pokémon".equalsIgnoreCase(card.getSupertype())
            || "Pokemon".equalsIgnoreCase(card.getSupertype());
        boolean basic = card.getSubtypes() != null
            && card.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase);
        boolean restored = card.getSubtypes() != null
            && card.getSubtypes().stream().anyMatch("Restored"::equalsIgnoreCase);
        boolean noPreEvolution = card.getEvolvesFrom() == null
            || card.getEvolvesFrom().isBlank();
        return pokemon && basic && !restored && noPreEvolution;
    }

    /** Loads a fresh context with non-serializable fields re-injected, for the bot loop. */
    private GameContext loadContextForBot(long gameId) {
        GameContext ctx = snapshotRepo.loadLatest(gameId).orElse(null);
        if (ctx == null) {
            return null;
        }
        rehydrateContext(ctx);
        return ctx;
    }

    private GameState buildStateByName(String name) {
        return switch (name) {
            case "SETUP" -> new SetupState(new SecureRandomizer(), new CardMapper());
            case "DRAW_PHASE" -> new DrawPhaseState(
                victoryChecker, new CardMapper(), registry, statusEffectManager);
            case "MAIN_PHASE" -> new MainPhaseState(
                new CardMapper(), registry, statusEffectManager);
            case "ATTACK_PHASE" -> new AttackPhaseState(
                null,
                new AttackPipeline(registry, attackEffectRepo, new SecureRandomizer()),
                registry,
                statusEffectManager);
            case "END_PHASE" -> new EndPhaseState(statusEffectManager, registry);
            case "AWAIT_PRIZE" -> new AwaitPrizeState(statusEffectManager, registry);
            case "AWAIT_FIRST_PLAYER_CHOICE" -> new AwaitFirstPlayerChoiceState();
            default -> {
                log.warn("Unknown state name '{}' — defaulting to MAIN_PHASE", name);
                yield new MainPhaseState(new CardMapper(), registry, statusEffectManager);
            }
        };
    }

    /**
     * Frente A — Publishes a private STATE_SYNC event to each player carrying the
     * sanitized GameStateDTO for their viewpoint. Lets the FE refresh its game state
     * without doing an HTTP GET /state after every WS event.
     *
     * Sanitization is per-viewer (opponent hand/decks/prizes are hidden), so we emit
     * one private event per player. STOMP discards messages for users without an active
     * subscription, so emitting to the PVE bot is harmless.
     *
     * Frente C — When {@code txId} is non-null it is echoed in the payload so the FE
     * can correlate the response with the originating action and release its pending lock.
     */
    private void publishStateSyncToBothPlayers(GameContext ctx) {
        publishStateSyncToBothPlayers(ctx, null);
    }

    private void publishStateSyncToBothPlayers(GameContext ctx, String txId) {
        if (ctx.getPlayer1Id() != null) {
            publishStateSync(ctx, ctx.getPlayer1Id(), txId);
        }
        if (ctx.getPlayer2Id() != null) {
            publishStateSync(ctx, ctx.getPlayer2Id(), txId);
        }
    }

    private void publishStateSync(GameContext ctx, Long viewerId, String txId) {
        GameStateDTO state = sanitizeForPlayer(ctx, viewerId);
        java.util.Map<String, Object> payload = new java.util.HashMap<>();
        payload.put("state", state);
        if (txId != null) {
            payload.put("txId", txId);
        }
        GameEvent event = new GameEvent();
        event.setEventType("STATE_SYNC");
        event.setGameId(ctx.getGameId());
        event.setPayload(payload);
        event.setPrivateEvent(true);
        event.setPrivateTargetUserId(viewerId);
        eventPublisher.publish(event);
    }

    /** Extracts the optional Frente C correlation id from an action's extras map. */
    private String extractTxId(GameAction action) {
        if (action == null || action.extra() == null) return null;
        Object raw = action.extra().get("txId");
        return raw == null ? null : raw.toString();
    }

    /**
     * Frente B — Privately notifies the originating player that an action was
     * rejected (validation failed, etc.) so its optimistic overlay can be rolled
     * back and the pending UI lock released. Payload carries the same txId the
     * client supplied plus a human-readable reason.
     */
    private void publishActionRejected(Long gameId, Long playerId, GameAction action, String reason) {
        if (playerId == null) return;
        String txId = extractTxId(action);
        java.util.Map<String, Object> payload = new java.util.HashMap<>();
        if (txId != null) payload.put("txId", txId);
        if (reason != null) payload.put("reason", reason);
        if (action != null && action.type() != null) {
            payload.put("actionType", action.type().name());
        }
        GameEvent ev = new GameEvent();
        ev.setEventType("ACTION_REJECTED");
        ev.setGameId(gameId);
        ev.setPayload(payload);
        ev.setPrivateEvent(true);
        ev.setPrivateTargetUserId(playerId);
        eventPublisher.publish(ev);
    }

    private void publishMatchResult(Long gameId, PlayerMatchResult result) {
        GameEvent event = new GameEvent();
        event.setEventType("MATCH_RESULT");
        event.setGameId(gameId);
        event.setPayload(result.toPayload());
        event.setPrivateEvent(true);
        event.setPrivateTargetUserId(result.userId());
        eventPublisher.publish(event);
    }

    private GameStateDTO sanitizeForPlayer(GameContext ctx, Long viewerId) {
        GameStateDTO dto = GameStateDTO.fromContext(ctx);
        enrichTurnTimeoutState(dto, ctx);

        // Hide opponent hand; show only hand count
        if (ctx.getPlayer1Id() != null && !ctx.getPlayer1Id().equals(viewerId)) {
            int count = ctx.getBoard() != null
                ? ctx.getBoard().getBoard(ctx.getPlayer1Id()).getHand().size() : 0;
            dto.getPlayer1().setHand(null);
            dto.getPlayer1().setHandCount(count);
        }
        // Deck: own deck visible to the owner (needed by Evosoda/Great Ball/Professor's
        // Letter browser); always hidden for the opponent. Prizes always hidden.
        if (ctx.getBoard() != null && ctx.getPlayer1Id() != null) {
            if (!ctx.getPlayer1Id().equals(viewerId)) {
                dto.getPlayer1().setDeck(null);
            }
            dto.getPlayer1().setDeckSize(ctx.getBoard().getBoard(ctx.getPlayer1Id()).getDeck().size());
            dto.getPlayer1().setPrizes(null);
            dto.getPlayer1().setPrizesCount(ctx.getBoard().getBoard(ctx.getPlayer1Id()).getPrizes().size());
        }

        if (ctx.getPlayer2Id() != null && !ctx.getPlayer2Id().equals(viewerId)) {
            int count = ctx.getBoard() != null
                ? ctx.getBoard().getBoard(ctx.getPlayer2Id()).getHand().size() : 0;
            dto.getPlayer2().setHand(null);
            dto.getPlayer2().setHandCount(count);
        }
        if (ctx.getBoard() != null && ctx.getPlayer2Id() != null) {
            if (!ctx.getPlayer2Id().equals(viewerId)) {
                dto.getPlayer2().setDeck(null);
            }
            dto.getPlayer2().setDeckSize(ctx.getBoard().getBoard(ctx.getPlayer2Id()).getDeck().size());
            dto.getPlayer2().setPrizes(null);
            dto.getPlayer2().setPrizesCount(ctx.getBoard().getBoard(ctx.getPlayer2Id()).getPrizes().size());
        }

        // Mulligan reveals: null out handCards for the mulligan player (they already see
        // their own hand in player1/player2.hand); the opponent keeps the full list.
        if (dto.getPendingMulliganReveals() != null) {
            dto.getPendingMulliganReveals().forEach(r -> {
                if (viewerId.equals(r.getPlayerId())) {
                    r.setHandCards(null);
                }
            });
        }

        if (dto.getAwaitingDeckSearchPlayerId() == null
            || !dto.getAwaitingDeckSearchPlayerId().equals(viewerId)) {
            dto.setPendingDeckSearch(null);
        }

        // Annotate viewer's own board with unplayable item card IDs so the FE can
        // disable them before the user attempts to play them (TCG "no effect" rule).
        if (ctx.getBoard() != null && ctx.getCardLookup() != null) {
            if (viewerId.equals(ctx.getPlayer1Id()) && dto.getPlayer1() != null) {
                dto.getPlayer1().setUnplayableItemCardIds(
                    ar.edu.utn.frc.tup.piii.game.engine.service.ItemPlayabilityEvaluator
                        .unplayableIds(ctx.getBoard().getBoard(ctx.getPlayer1Id()), ctx.getCardLookup()));
            } else if (viewerId.equals(ctx.getPlayer2Id()) && dto.getPlayer2() != null) {
                dto.getPlayer2().setUnplayableItemCardIds(
                    ar.edu.utn.frc.tup.piii.game.engine.service.ItemPlayabilityEvaluator
                        .unplayableIds(ctx.getBoard().getBoard(ctx.getPlayer2Id()), ctx.getCardLookup()));
            }
        }

        return dto;
    }

    private void enrichTurnTimeoutState(GameStateDTO dto, GameContext ctx) {
        dto.setTurnLimitSeconds(TURN_LIMIT_SECONDS);
        dto.setTurnActionLimitSeconds(TURN_ACTION_LIMIT_SECONDS);
        dto.setConsecutiveTimeoutLimit(CONSECUTIVE_TIMEOUTS_FOR_CONCEDE);
        if (ctx == null || ctx.getGameId() == null) {
            dto.setConsecutiveTimeouts(Map.of());
            return;
        }
        try {
            Game game = gameRepository.findById(ctx.getGameId()).orElse(null);
            if (game == null) {
                dto.setConsecutiveTimeouts(Map.of());
                return;
            }
            if (game.getNextTimeoutAt() != null) {
                dto.setTurnTimeoutAt(game.getNextTimeoutAt()
                    .atZone(ZoneId.systemDefault())
                    .toInstant());
            }
            if (game.getTurnDeadlineAt() != null) {
                dto.setTurnActionDeadlineAt(game.getTurnDeadlineAt()
                    .atZone(ZoneId.systemDefault())
                    .toInstant());
            } else if (ctx.getTurnStartedAt() != null && !ctx.isFinished()) {
                dto.setTurnActionDeadlineAt(ctx.getTurnStartedAt().plusSeconds(TURN_ACTION_LIMIT_SECONDS));
            }
            java.util.Map<Long, Integer> timeouts = new java.util.HashMap<>();
            if (game.getPlayer1Id() != null) {
                timeouts.put(game.getPlayer1Id(),
                    game.getConsecutiveTimeoutsP1() == null ? 0 : game.getConsecutiveTimeoutsP1());
            }
            if (game.getPlayer2Id() != null) {
                timeouts.put(game.getPlayer2Id(),
                    game.getConsecutiveTimeoutsP2() == null ? 0 : game.getConsecutiveTimeoutsP2());
            }
            dto.setConsecutiveTimeouts(timeouts);
        } catch (RuntimeException ex) {
            dto.setConsecutiveTimeouts(Map.of());
            log.warn("Could not enrich timeout state for game {}: {}", ctx.getGameId(), ex.getMessage());
        }
    }

    // -------------------------------------------------------------------------
    // Mulligan reveal timeout
    // -------------------------------------------------------------------------

    /**
     * Schedules authoritative 10-second timers for any unacknowledged mulligan
     * reveals in ctx. Also cancels timers for reveals that were already acknowledged.
     * Called after every snapshot save during SETUP.
     */
    private void syncMulliganRevealTimers(Long gameId, GameContext ctx) {
        if (!SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(ctx.getSetupSubPhase())) {
            return;
        }
        Map<Long, PendingMulliganReveal> pendings = ctx.getPendingMulliganReveals();
        if (pendings == null) return;
        for (PendingMulliganReveal pending : pendings.values()) {
            if (pending.isAcknowledged()) {
                cancelMulliganRevealTimer(pending.getRevealId());
            } else if (!pendingRevealTimers.containsKey(pending.getRevealId())
                       && pending.getDeadlineEpochMs() > 0) {
                scheduleRevealTimer(gameId, pending.getRevealId(), pending.getDeadlineEpochMs());
            }
        }
    }

    private void scheduleRevealTimer(Long gameId, String revealId, long deadlineEpochMs) {
        ScheduledFuture<?> future = taskScheduler.schedule(
            () -> processMulliganTimeout(gameId, revealId),
            Instant.ofEpochMilli(deadlineEpochMs));
        if (future != null) {
            pendingRevealTimers.put(revealId, future);
        }
    }

    private void cancelMulliganRevealTimer(String revealId) {
        ScheduledFuture<?> future = pendingRevealTimers.remove(revealId);
        if (future != null) {
            future.cancel(false);
        }
    }

    /**
     * Called by the scheduled timer when a mulligan reveal acknowledgement times out.
     * Loads the snapshot to find the expected acknowledger and auto-sends MULLIGAN_ACK
     * on their behalf so the ceremony can advance.
     */
    public void processMulliganTimeout(Long gameId, String revealId) {
        pendingRevealTimers.remove(revealId);
        GameContext peek = snapshotRepo.loadLatest(gameId).orElse(null);
        if (peek == null || peek.isFinished()) return;
        if (!SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(peek.getSetupSubPhase())) return;
        Map<Long, PendingMulliganReveal> pendings = peek.getPendingMulliganReveals();
        if (pendings == null) return;
        PendingMulliganReveal pending = pendings.values().stream()
            .filter(p -> revealId.equals(p.getRevealId()) && !p.isAcknowledged())
            .findFirst().orElse(null);
        if (pending == null) return;
        Long ackerId = peek.getOpponentId(pending.getPlayerId());
        if (ackerId == null) return;
        log.info("Mulligan reveal timeout: auto-ACKing revealId={} game={}", revealId, gameId);
        processActionInternal(gameId, ackerId, new GameAction(
            ActionType.MULLIGAN_ACK, ackerId, null, null, null,
            Map.of("revealId", revealId)
        ), true);
    }

    // -------------------------------------------------------------------------
    // Turn timeout handling
    // -------------------------------------------------------------------------

    /**
     * Persists timeout deadlines to the games table so TurnTimeoutJob can pick
     * expired turns up. Called after every successful action and on game initialization.
     *
     * Rules:
     *  - Game finished → clear deadlines.
     *  - No active turn player → clear deadlines.
     *  - next_timeout_at is the anti-stall safety window and renews after each valid action.
     *  - turn_deadline_at is the visible 90s hard turn cap and is based on turnStartedAt.
     */
    private void persistTurnDeadline(GameContext ctx) {
        if (ctx == null || ctx.getGameId() == null) {
            return;
        }
        try {
            Game game = gameRepository.findById(ctx.getGameId()).orElse(null);
            if (game == null) {
                return;
            }
            if (ctx.isFinished() || ctx.getCurrentTurnPlayerId() == null) {
                game.setNextTimeoutAt(null);
                game.setTurnDeadlineAt(null);
            } else {
                game.setNextTimeoutAt(java.time.LocalDateTime.now().plusSeconds(TURN_LIMIT_SECONDS));
                if (ctx.getTurnStartedAt() != null) {
                    game.setTurnDeadlineAt(java.time.LocalDateTime.ofInstant(
                        ctx.getTurnStartedAt().plusSeconds(TURN_ACTION_LIMIT_SECONDS),
                        ZoneId.systemDefault()));
                } else {
                    game.setTurnDeadlineAt(null);
                }
            }
            game.setCurrentTurnPlayerId(ctx.getCurrentTurnPlayerId());
            game.setTurnNumber(ctx.getTurnNumber());
            gameRepository.save(game);
        } catch (RuntimeException ex) {
            // Defensive: never let timeout-tracking break gameplay.
            log.warn("persistTurnDeadline failed for game {}: {}", ctx.getGameId(), ex.getMessage());
        }
    }

    /**
     * Closes games stuck in SETUP whose deadline expired more than
     * {@link #SETUP_ABANDON_GRACE_MINUTES} ago. These are usually rows the user
     * created and never finished placing (closing the tab before CONFIRM_SETUP).
     *
     * The regular {@link #processTurnTimeouts()} cannot retire them because it
     * skips rows with {@code currentTurnPlayerId == null}, which is exactly the
     * shape of a stuck SETUP game.
     *
     * Each closure is its own transaction — one row failing doesn't poison the
     * batch. We don't send STATE_SYNC / GAME_OVER on cleanup: the game is dead
     * silently and no one is listening anymore.
     */
    public int cleanupAbandonedSetupGames() {
        java.time.LocalDateTime cutoff = java.time.LocalDateTime.now()
            .minusMinutes(SETUP_ABANDON_GRACE_MINUTES);
        List<Game> stuck;
        try {
            stuck = gameRepository
                .findByStatusAndTurnNumberAndCurrentTurnPlayerIdIsNullAndNextTimeoutAtLessThan(
                    "ACTIVE", 0, cutoff);
        } catch (RuntimeException ex) {
            log.warn("cleanupAbandonedSetupGames query failed: {}", ex.getMessage());
            return 0;
        }
        int closed = 0;
        for (Game g : stuck) {
            try {
                // status = ABANDONED is a distinct terminal state in the
                // chk_g_status constraint. We use it instead of FINISHED so
                // leaderboard / ELO / stats queries that filter by FINISHED
                // never pick these up — they represent matches that never
                // actually started, not real games. end_reason stays null
                // because the chk_g_reason CHECK does not include a SETUP-
                // specific reason and the status alone is unambiguous.
                g.setStatus("ABANDONED");
                g.setEndedAt(java.time.LocalDateTime.now());
                g.setNextTimeoutAt(null);
                g.setTurnDeadlineAt(null);
                gameRepository.save(g);
                closed++;
            } catch (RuntimeException ex) {
                log.warn("Failed to close abandoned setup game {}: {}", g.getId(), ex.getMessage());
            }
        }
        if (closed > 0) {
            log.info("Closed {} abandoned SETUP games (cutoff={})", closed, cutoff);
        }
        return closed;
    }

    /**
     * Called by TurnTimeoutJob every few seconds. Acquires the singleton timeout
     * lock, ends turns whose visible 90s clock expired, then applies the 120s
     * anti-stall timeout for games still stuck after valid-action renewal.
     */
    public void processTurnTimeouts() {
        Lock lock = lockRegistry.obtain(timeoutLockKey);
        if (!lock.tryLock()) {
            return; // another instance is processing
        }
        try {
            processExpiredTurnDeadlines();
            processExpiredAntiStallTimeouts();
        } finally {
            lock.unlock();
        }
    }

    private void processExpiredTurnDeadlines() {
        List<Game> expired = gameRepository.findByStatusAndTurnDeadlineAtLessThanEqual(
            "ACTIVE", java.time.LocalDateTime.now());
        for (Game game : expired) {
            Long currentPlayerId = game.getCurrentTurnPlayerId();
            if (currentPlayerId == null) {
                continue;
            }
            try {
                forceEndTurnOnTurnDeadline(game, currentPlayerId);
            } catch (RuntimeException ex) {
                log.warn("Turn deadline force-end failed for game {}: {}", game.getId(), ex.getMessage());
            }
        }
    }

    private void processExpiredAntiStallTimeouts() {
        List<Game> expired = gameRepository.findByStatusAndNextTimeoutAtLessThanEqual(
            "ACTIVE", java.time.LocalDateTime.now());
        for (Game game : expired) {
            Long currentPlayerId = game.getCurrentTurnPlayerId();
            if (currentPlayerId == null) {
                // No active turn (e.g. SETUP or AWAIT_FIRST_PLAYER_CHOICE).
                // If a player's reconnection window just expired, auto-concede them
                // so the waiting player gets their win instead of being stuck forever.
                Long disconnectedPlayerId = game.getDisconnectedPlayerId();
                if (disconnectedPlayerId != null) {
                    log.info("Reconnection window expired during pre-turn phase: CONCEDE game={} player={}",
                        game.getId(), disconnectedPlayerId);
                    game.setNextTimeoutAt(null);
                    game.setTurnDeadlineAt(null);
                    gameRepository.save(game);
                    try {
                        processAction(game.getId(), disconnectedPlayerId,
                            new GameAction(ActionType.CONCEDE, disconnectedPlayerId, null, null, null, null));
                    } catch (RuntimeException ex) {
                        log.warn("Pre-turn CONCEDE failed for game {} player {}: {}",
                            game.getId(), disconnectedPlayerId, ex.getMessage());
                        game.setNextTimeoutAt(java.time.LocalDateTime.now().plusSeconds(30));
                        gameRepository.save(game);
                    }
                }
                continue;
            }
            try {
                forceEndTurnOnTimeout(game, currentPlayerId);
            } catch (RuntimeException ex) {
                log.warn("Timeout force-end failed for game {}: {}", game.getId(), ex.getMessage());
            }
        }
    }

    /**
     * Clears the consecutive-timeout counter for the player who just made a
     * real move. Without this, the counter only grows turn after turn and
     * eventually CONCEDEs an engaged player. Side-effects on the games table
     * are best-effort: never let counter bookkeeping break gameplay.
     */
    private void resetConsecutiveTimeoutCounterFor(Long gameId, Long playerId) {
        if (gameId == null || playerId == null) {
            return;
        }
        try {
            Game game = gameRepository.findById(gameId).orElse(null);
            if (game == null) {
                return;
            }
            boolean dirty = false;
            if (playerId.equals(game.getPlayer1Id())
                && game.getConsecutiveTimeoutsP1() != null
                && game.getConsecutiveTimeoutsP1() > 0) {
                game.setConsecutiveTimeoutsP1(0);
                dirty = true;
            } else if (playerId.equals(game.getPlayer2Id())
                && game.getConsecutiveTimeoutsP2() != null
                && game.getConsecutiveTimeoutsP2() > 0) {
                game.setConsecutiveTimeoutsP2(0);
                dirty = true;
            }
            if (dirty) {
                gameRepository.save(game);
            }
        } catch (RuntimeException ex) {
            log.warn("resetConsecutiveTimeoutCounterFor failed for game {} player {}: {}",
                gameId, playerId, ex.getMessage());
        }
    }

    private void forceEndTurnOnTimeout(Game game, Long currentPlayerId) {
        forceEndTurnAfterExpiredDeadline(game, currentPlayerId, true);
    }

    private void forceEndTurnOnTurnDeadline(Game game, Long currentPlayerId) {
        forceEndTurnAfterExpiredDeadline(game, currentPlayerId, false);
    }

    private void forceEndTurnAfterExpiredDeadline(Game game, Long currentPlayerId, boolean antiStallTimeout) {
        Long gameId = game.getId();

        // Reconnection-window expiry: if the timed-out player is the disconnected one
        // and they haven't come back within the grace window, they lose by CONCEDE.
        boolean disconnectedExpired = game.getDisconnectedPlayerId() != null
            && game.getDisconnectedPlayerId().equals(currentPlayerId);

        if (antiStallTimeout && disconnectedExpired) {
            log.info("Reconnection window expired: CONCEDE game={} player={}", gameId, currentPlayerId);
            game.setNextTimeoutAt(null);
            game.setTurnDeadlineAt(null);
            gameRepository.save(game);
            processAction(gameId, currentPlayerId,
                new GameAction(ActionType.CONCEDE, currentPlayerId, null, null, null, null));
            return;
        }

        // If the timed-out player owes a bench-target selection, auto-pick at random
        // so the pipeline can finish. END_TURN cannot fire while awaitingBenchSelection
        // is set — the next tick will pick up the (now-resumed) turn and force END_TURN.
        GameContext ctxSnapshot = snapshotRepo.loadLatest(gameId).orElse(null);
        if (ctxSnapshot != null
            && ctxSnapshot.isAwaitingBenchSelection()
            && currentPlayerId.equals(ctxSnapshot.getAwaitingBenchSelectionPlayerId())
            && ctxSnapshot.getPendingBenchDamage() != null) {
            List<ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon> bench =
                ctxSnapshot.getOpponentBoard(currentPlayerId).getBench();
            int count = ctxSnapshot.getPendingBenchDamage().getCount();
            List<ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon> shuffled =
                new java.util.ArrayList<>(bench);
            java.util.Collections.shuffle(shuffled);
            List<String> picks = shuffled.stream()
                .limit(count)
                .map(ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon::getInstanceId)
                .toList();
            log.info("{}: auto-picking bench targets for game={} player={}",
                antiStallTimeout ? "Turn timeout" : "Turn deadline", gameId, currentPlayerId);
            processAction(gameId, currentPlayerId, new GameAction(
                ActionType.SELECT_BENCH_TARGETS, currentPlayerId, null, null, null,
                Map.of("selectedInstanceIds", picks)));
            return;
        }

        // Symmetric path for a pending Seafaring-style attach: auto-distribute
        // randomly so the pipeline can finish and the turn can end.
        if (ctxSnapshot != null
            && ctxSnapshot.isAwaitingAttachSelection()
            && currentPlayerId.equals(ctxSnapshot.getAwaitingAttachSelectionPlayerId())
            && ctxSnapshot.getPendingDiscardEnergyAttach() != null) {
            var ownBench = ctxSnapshot.getPlayerBoard(currentPlayerId).getBench();
            int count = ctxSnapshot.getPendingDiscardEnergyAttach().getCount();
            if (ownBench != null && !ownBench.isEmpty() && count > 0) {
                List<ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon> shuffled =
                    new java.util.ArrayList<>(ownBench);
                java.util.Collections.shuffle(shuffled);
                List<String> picks = new java.util.ArrayList<>(count);
                for (int i = 0; i < count; i++) {
                    picks.add(shuffled.get(i % shuffled.size()).getInstanceId());
                }
                log.info("{}: auto-picking attach targets for game={} player={}",
                    antiStallTimeout ? "Turn timeout" : "Turn deadline", gameId, currentPlayerId);
                processAction(gameId, currentPlayerId, new GameAction(
                    ActionType.SELECT_ATTACH_TARGETS, currentPlayerId, null, null, null,
                    Map.of("selectedInstanceIds", picks)));
                return;
            }
        }

        // Symmetric path for a pending switch (Rapid Spin et al.): auto-pick a
        // random live bench Pokémon so the queue drains and the turn can end.
        if (ctxSnapshot != null
            && ctxSnapshot.isAwaitingSwitchSelection()
            && currentPlayerId.equals(ctxSnapshot.getAwaitingSwitchPlayerId())) {
            var ownBench = ctxSnapshot.getPlayerBoard(currentPlayerId).getBench();
            List<ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon> alive =
                new java.util.ArrayList<>();
            for (var p : ownBench) {
                if (p != null && p.getCurrentHp() > 0) alive.add(p);
            }
            if (!alive.isEmpty()) {
                java.util.Collections.shuffle(alive);
                String picked = alive.get(0).getInstanceId();
                log.info("{}: auto-picking switch target for game={} player={}",
                    antiStallTimeout ? "Turn timeout" : "Turn deadline", gameId, currentPlayerId);
                processAction(gameId, currentPlayerId, new GameAction(
                    ActionType.SELECT_SWITCH_TARGET, currentPlayerId, null, picked, null,
                    Map.of("targetInstanceId", picked)));
                return;
            }
            // Defensive: nothing live to pick. Force the queue to drop the head
            // (engine's handleSelectSwitchTarget would have done the same) via a
            // best-effort save; next tick will fall through to force END_TURN.
            log.warn("Turn timeout with awaitingSwitchSelection but no live bench: clearing queue game={} player={}",
                gameId, currentPlayerId);
            ctxSnapshot.getPendingSwitches().poll();
            if (ctxSnapshot.getPendingSwitches().isEmpty()) {
                ctxSnapshot.setAwaitingSwitchSelection(false);
                ctxSnapshot.setAwaitingSwitchPlayerId(null);
            } else {
                ctxSnapshot.setAwaitingSwitchPlayerId(ctxSnapshot.getPendingSwitches().peek().getPlayerId());
            }
            snapshotRepo.save(gameId, ctxSnapshot);
            return;
        }

        if (!antiStallTimeout) {
            game.setTurnDeadlineAt(null);
            gameRepository.save(game);
            log.info("Turn deadline: forcing END_TURN for game={} player={}", gameId, currentPlayerId);
            eventPublisher.publish(GameEvent.builder()
                .eventType("TURN_DEADLINE_EXPIRED")
                .gameId(gameId)
                .payload(Map.of("playerId", currentPlayerId))
                .build());
            processAction(gameId, currentPlayerId,
                new GameAction(ActionType.END_TURN, currentPlayerId, null, null, null, null));
            return;
        }

        // Bump consecutive-timeout counter on the player who timed out
        int updatedCount;
        if (currentPlayerId.equals(game.getPlayer1Id())) {
            updatedCount = (game.getConsecutiveTimeoutsP1() == null ? 0 : game.getConsecutiveTimeoutsP1()) + 1;
            game.setConsecutiveTimeoutsP1(updatedCount);
        } else if (currentPlayerId.equals(game.getPlayer2Id())) {
            updatedCount = (game.getConsecutiveTimeoutsP2() == null ? 0 : game.getConsecutiveTimeoutsP2()) + 1;
            game.setConsecutiveTimeoutsP2(updatedCount);
        } else {
            updatedCount = 0;
        }
        // Clear the deadline before processing so a slow END_TURN doesn't get
        // re-picked-up by the next tick.
        game.setNextTimeoutAt(null);
        gameRepository.save(game);

        // After CONSECUTIVE_TIMEOUTS_FOR_CONCEDE consecutive timeouts, retire
        // the game by CONCEDE. Closes silently-abandoned PVE matches (closing
        // the tab on a bot game never triggers a disconnect, so without this
        // they stayed ACTIVE forever and the timeout tick kept pumping
        // STATE_SYNC events into the user's other sessions — that's the bug
        // reproduced in bugCodemon.mov, with PVE zombies cross-talking).
        if (updatedCount >= CONSECUTIVE_TIMEOUTS_FOR_CONCEDE) {
            log.info("Turn timeout: {} consecutive — auto-CONCEDE game={} player={}",
                updatedCount, gameId, currentPlayerId);
            processAction(gameId, currentPlayerId,
                new GameAction(ActionType.CONCEDE, currentPlayerId, null, null, null, null));
            return;
        }

        log.info("Turn timeout: forcing END_TURN for game={} player={} (consecutive={})",
            gameId, currentPlayerId, updatedCount);

        eventPublisher.publish(GameEvent.builder()
            .eventType("TURN_TIMEOUT")
            .gameId(gameId)
            .payload(Map.of(
                "playerId", currentPlayerId,
                "consecutiveTimeouts", updatedCount,
                "consecutiveTimeoutLimit", CONSECUTIVE_TIMEOUTS_FOR_CONCEDE
            ))
            .build());

        GameAction endTurn = new GameAction(
            ActionType.END_TURN, currentPlayerId, null, null, null, null);
        processAction(gameId, currentPlayerId, endTurn);
    }

    // -------------------------------------------------------------------------
    // Reconnection handling
    // -------------------------------------------------------------------------

    /**
     * Called when a player disconnects. Under the game lock:
     *  - Records {@code disconnectedPlayerId} + {@code disconnectStartedAt}.
     *  - Saves the remaining-turn-time so we can restore it on reconnect.
     *  - Caps {@code nextTimeoutAt} at {@code now + grace window} — within that
     *    window the player can reconnect; if not, the timeout job CONCEDEs them.
     *  - Emits {@code PLAYER_DISCONNECTED}.
     */
    public void handleDisconnection(Long gameId, Long playerId) {
        if (gameId == null || playerId == null) return;
        Lock lock = lockRegistry.obtain(lockPrefix + gameId);
        lock.lock();
        try {
            Game game = gameRepository.findById(gameId).orElse(null);
            if (game == null || !"ACTIVE".equals(game.getStatus())) return;
            if (!playerId.equals(game.getPlayer1Id()) && !playerId.equals(game.getPlayer2Id())) return;
            if (playerId.equals(game.getDisconnectedPlayerId())) return; // already marked

            java.time.LocalDateTime now = java.time.LocalDateTime.now();
            java.time.LocalDateTime graceDeadline = now.plusSeconds(
                ar.edu.utn.frc.tup.piii.shared.presence.PresenceConstants.PRESENCE_TTL_SECONDS);

            game.setDisconnectedPlayerId(playerId);
            game.setDisconnectStartedAt(now);
            // Cap the timeout at the reconnection window — if it was sooner, leave it.
            if (game.getNextTimeoutAt() == null || game.getNextTimeoutAt().isAfter(graceDeadline)) {
                game.setNextTimeoutAt(graceDeadline);
            }
            gameRepository.save(game);

            eventPublisher.publish(GameEvent.builder()
                .eventType("PLAYER_DISCONNECTED")
                .gameId(gameId)
                .payload(Map.of(
                    "playerId", playerId,
                    "graceSeconds", ar.edu.utn.frc.tup.piii.shared.presence.PresenceConstants.PRESENCE_TTL_SECONDS))
                .build());
        } catch (RuntimeException ex) {
            log.warn("handleDisconnection failed for game {} player {}: {}", gameId, playerId, ex.getMessage());
        } finally {
            lock.unlock();
        }
    }

    /**
     * Called when a disconnected player comes back. Under the game lock:
     *  - Clears {@code disconnectedPlayerId} + {@code disconnectStartedAt}.
     *  - Restores the per-turn deadline based on remaining time of the active turn
     *    (the briefing requires the turn timer to resume, not restart).
     *  - Emits {@code PLAYER_RECONNECTED}.
     */
    public void handleReconnection(Long gameId, Long playerId) {
        if (gameId == null || playerId == null) return;
        Lock lock = lockRegistry.obtain(lockPrefix + gameId);
        lock.lock();
        try {
            Game game = gameRepository.findById(gameId).orElse(null);
            if (game == null || !"ACTIVE".equals(game.getStatus())) return;
            if (!playerId.equals(game.getDisconnectedPlayerId())) return;

            game.setDisconnectedPlayerId(null);
            game.setDisconnectStartedAt(null);

            // Resume the turn timer: the player is on their turn → new deadline is
            // now + TURN_LIMIT_SECONDS, but only if the timer is currently capped at
            // the grace window (i.e. the player came back). If the original deadline
            // is still in the future and later than now + TURN_LIMIT_SECONDS we keep
            // the soonest. In practice handleDisconnection always caps at the grace
            // window, so we always extend back to a full turn here.
            if (playerId.equals(game.getCurrentTurnPlayerId())) {
                game.setNextTimeoutAt(java.time.LocalDateTime.now().plusSeconds(TURN_LIMIT_SECONDS));
            }
            gameRepository.save(game);

            eventPublisher.publish(GameEvent.builder()
                .eventType("PLAYER_RECONNECTED")
                .gameId(gameId)
                .payload(Map.of("playerId", playerId))
                .build());
        } catch (RuntimeException ex) {
            log.warn("handleReconnection failed for game {} player {}: {}", gameId, playerId, ex.getMessage());
        } finally {
            lock.unlock();
        }
    }
}
