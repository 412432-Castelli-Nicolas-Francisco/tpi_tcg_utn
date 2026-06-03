package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.bot.BotEasyStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotTurnService;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.EventPublisherPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.MatchClosurePort;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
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
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupState;
import ar.edu.utn.frc.tup.piii.shared.exception.InvalidActionException;
import ar.edu.utn.frc.tup.piii.shared.exception.NotYourTurnException;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.locks.Lock;

/**
 * The ONLY @Service in the game engine core.
 * Facade pattern — entry point for all game actions.
 * All POJO services (DamageCalculator, etc.) are instantiated here and passed by constructor.
 */
@Slf4j
@Service
public class GameEngine {

    // --- Spring-managed dependencies (injected by constructor) ---
    @Getter
    private final CardHandlerRegistry registry;
    private final SnapshotRepositoryPort snapshotRepo;
    private final EventPublisherPort eventPublisher;
    private final LockRegistry lockRegistry;
    private final AttackEffectRepositoryPort attackEffectRepo;
    private final MatchClosurePort matchClosurePort;
    private final String lockPrefix;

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
            @Value("${spring.profiles.active:dev}") String profile) {

        this.registry = registry;
        this.snapshotRepo = snapshotRepo;
        this.eventPublisher = eventPublisher;
        this.lockRegistry = lockRegistry;
        this.attackEffectRepo = attackEffectRepo;
        this.matchClosurePort = matchClosurePort;
        this.lockPrefix = profile + ":lock:game:";

        // Build POJO core services
        this.damageCalculator = new DamageCalculator(registry);
        this.statusEffectManager = new StatusEffectManager(new SecureRandomizer(), registry);
        this.victoryChecker = new VictoryConditionChecker();
        this.energyValidator = new EnergyRequirementValidator();

        // Bot executor calls processActionInternal() via lambda — self-reference is safe after
        // construction. triggerBot=false prevents each bot action from spawning another async
        // bot turn (the BotTurnService loop already drives the whole turn).
        this.botTurnService = new BotTurnService(
            new BotEasyStrategy(new java.security.SecureRandom(), energyValidator, registry),
            (ctx2, action) -> {
                Long actingId;
                if (ctx2.isAwaitingReplacement()) actingId = ctx2.getAwaitingReplacementPlayerId();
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
                    victoryChecker.declareWinner(ctx, ctx.getOpponentId(playerId), "CONCEDE");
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

            // Drain events and publish — clients notified first, then persistence
            List<GameEvent> events = ctx.drainEvents();
            events.forEach(eventPublisher::publish);

            snapshotRepo.save(gameId, ctx);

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
                matchClosurePort.closeMatch(
                    gameId,
                    ctx.getWinnerId(),
                    ctx.getLoserId(),
                    ctx.getMatchType(),
                    ctx.isSuddenDeath());
            }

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
        GameContext ctx = GameContext.builder()
            .gameId(gameId)
            .player1Id(player1Id)
            .player2Id(player2Id)
            .matchType(matchType)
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

        // Frente A — emit STATE_SYNC so the FE has the initial board without an
        // extra HTTP GET /state on game creation.
        publishStateSyncToBothPlayers(ctx);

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
            return;
        }
        if ("AWAIT_FIRST_PLAYER_CHOICE".equals(ctx.getCurrentStateName())) {
            if (!playerId.equals(ctx.getCoinFlipWinnerId())) {
                throw new NotYourTurnException("Waiting for coin flip winner to choose who goes first");
            }
            return;
        }
        if (ctx.isAwaitingReplacement()) {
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
        if (ctx.isAwaitingReplacement()) {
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

    private GameStateDTO sanitizeForPlayer(GameContext ctx, Long viewerId) {
        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        // Hide opponent hand; show only hand count
        if (ctx.getPlayer1Id() != null && !ctx.getPlayer1Id().equals(viewerId)) {
            int count = ctx.getBoard() != null
                ? ctx.getBoard().getBoard(ctx.getPlayer1Id()).getHand().size() : 0;
            dto.getPlayer1().setHand(null);
            dto.getPlayer1().setHandCount(count);
        }
        // Always hide deck order and prizes for both players
        if (ctx.getBoard() != null && ctx.getPlayer1Id() != null) {
            dto.getPlayer1().setDeck(null);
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
            dto.getPlayer2().setDeck(null);
            dto.getPlayer2().setDeckSize(ctx.getBoard().getBoard(ctx.getPlayer2Id()).getDeck().size());
            dto.getPlayer2().setPrizes(null);
            dto.getPlayer2().setPrizesCount(ctx.getBoard().getBoard(ctx.getPlayer2Id()).getPrizes().size());
        }

        return dto;
    }
}
