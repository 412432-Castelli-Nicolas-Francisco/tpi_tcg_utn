package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.ApplyStatusContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

public class StatusEffectManager {

    private static final String STATUS_APPLIED = "STATUS_APPLIED";
    private static final String STATUS_REMOVED = "STATUS_REMOVED";
    private static final String BETWEEN_TURNS_DAMAGE = "BETWEEN_TURNS_DAMAGE";
    private static final String COIN_FLIP = "COIN_FLIP";
    private static final String POKEMON_KO = "POKEMON_KO";
    private static final String PRIZE_TAKEN = "PRIZE_TAKEN";

    private static final Set<StatusCondition> MUTUALLY_EXCLUSIVE = Set.of(
        StatusCondition.ASLEEP,
        StatusCondition.PARALYZED,
        StatusCondition.CONFUSED
    );

    private final RandomizerPort randomizer;
    private final CardHandlerRegistry registry;
    private final VictoryConditionChecker victoryConditionChecker;

    public StatusEffectManager(RandomizerPort randomizer, CardHandlerRegistry registry) {
        this(randomizer, registry, new VictoryConditionChecker());
    }

    public StatusEffectManager(
        RandomizerPort randomizer,
        CardHandlerRegistry registry,
        VictoryConditionChecker victoryConditionChecker
    ) {
        this.randomizer = Objects.requireNonNull(randomizer, "randomizer is required");
        this.registry = Objects.requireNonNull(registry, "registry is required");
        this.victoryConditionChecker = Objects.requireNonNull(
            victoryConditionChecker,
            "victoryConditionChecker is required"
        );
    }

    public void applyStatus(InPlayPokemon target, StatusCondition condition, GameContext ctx) {
        Objects.requireNonNull(target, "target is required");
        Objects.requireNonNull(condition, "condition is required");

        ApplyStatusContext statusCtx = new ApplyStatusContext(target, condition);
        if (ctx != null && ctx.getBoard() != null) {
            for (CardHandler handler : registry.getActiveHandlers(ctx.getBoard())) {
                handler.onBeforeApplyStatus(statusCtx, ctx);
            }
        }

        if (statusCtx.isBlocked()) {
            return;
        }

        if (condition == StatusCondition.POISONED && target.getStatusConditions().contains(condition)) {
            target.setPoisonDamage(target.getPoisonDamage() + 10);
        } else if (condition == StatusCondition.BURNED && target.getStatusConditions().contains(condition)) {
            target.setBurnDamage(target.getBurnDamage() + 20);
        } else if (MUTUALLY_EXCLUSIVE.contains(condition)) {
            target.getStatusConditions().removeAll(MUTUALLY_EXCLUSIVE);
        }

        target.getStatusConditions().add(condition);

        if (condition == StatusCondition.PARALYZED && ctx != null) {
            ctx.getParalyzedOnTurn().put(target.getInstanceId(), ctx.getTurnNumber());
        }

        publishStatusApplied(ctx, target, condition);
    }

    public void processBetweenTurns(GameContext ctx) {
        if (ctx == null || ctx.getBoard() == null) {
            return;
        }

        processActive(ctx, ctx.getBoard().getPlayer1Board());
        processActive(ctx, ctx.getBoard().getPlayer2Board());
        processConditionKnockOuts(ctx);
        victoryConditionChecker.checkAllConditions(ctx);
    }

    private void processActive(GameContext ctx, PlayerBoard board) {
        if (board == null || board.getActive() == null) {
            return;
        }

        InPlayPokemon active = board.getActive();
        if (active.getStatusConditions().contains(StatusCondition.POISONED)) {
            active.applyDamage(active.getPoisonDamage());
            publishBetweenTurnsDamage(ctx, board.getUserId(), active, StatusCondition.POISONED, active.getPoisonDamage());
        }

        if (active.getStatusConditions().contains(StatusCondition.BURNED)) {
            CoinResult result = randomizer.flipCoin();
            publishCoinFlip(ctx, board.getUserId(), active, StatusCondition.BURNED, result);
            if (result == CoinResult.TAILS) {
                active.applyDamage(active.getBurnDamage());
                publishBetweenTurnsDamage(ctx, board.getUserId(), active, StatusCondition.BURNED, active.getBurnDamage());
            }
        }

        if (active.getStatusConditions().contains(StatusCondition.ASLEEP)) {
            CoinResult result = randomizer.flipCoin();
            publishCoinFlip(ctx, board.getUserId(), active, StatusCondition.ASLEEP, result);
            if (result == CoinResult.HEADS) {
                removeStatus(ctx, board.getUserId(), active, StatusCondition.ASLEEP);
            }
        }

        if (active.getStatusConditions().contains(StatusCondition.PARALYZED)
            && paralyzedOnCurrentTurn(ctx, active)) {
            removeStatus(ctx, board.getUserId(), active, StatusCondition.PARALYZED);
            ctx.getParalyzedOnTurn().remove(active.getInstanceId());
        }
    }

    private boolean paralyzedOnCurrentTurn(GameContext ctx, InPlayPokemon active) {
        Integer appliedTurn = ctx.getParalyzedOnTurn().get(active.getInstanceId());
        return appliedTurn != null && appliedTurn == ctx.getTurnNumber();
    }

    private void processConditionKnockOuts(GameContext ctx) {
        PlayerBoard player1 = ctx.getBoard().getPlayer1Board();
        PlayerBoard player2 = ctx.getBoard().getPlayer2Board();
        processConditionKnockOut(ctx, player1, player2);
        if (!ctx.isFinished()) {
            processConditionKnockOut(ctx, player2, player1);
        }
    }

    private void processConditionKnockOut(GameContext ctx, PlayerBoard ownerBoard, PlayerBoard prizeTakerBoard) {
        if (ownerBoard == null || prizeTakerBoard == null || ownerBoard.getActive() == null) {
            return;
        }

        InPlayPokemon knockedOut = ownerBoard.getActive();
        if (knockedOut.getCurrentHp() > 0) {
            return;
        }

        int prizesToTake = knockedOut.isEx() || knockedOut.isMega() ? 2 : 1;
        ownerBoard.setActive(null);
        discardKnockedOutPokemon(ownerBoard, knockedOut);
        publishPokemonKnockedOut(ctx, ownerBoard.getUserId(), knockedOut, prizesToTake);

        int taken = takePrizes(prizeTakerBoard, prizesToTake);
        if (taken > 0) {
            publishPrizeTaken(ctx, prizeTakerBoard.getUserId(), taken, prizeTakerBoard.getPrizesCount());
        }

        victoryConditionChecker.checkPrizesWon(ctx, prizeTakerBoard.getUserId());
        if (ctx.isFinished()) {
            return;
        }

        if (ownerBoard.getBench().isEmpty()) {
            victoryConditionChecker.checkNoPokemon(ctx, ownerBoard.getUserId());
            return;
        }

        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(ownerBoard.getUserId());
    }

    private void discardKnockedOutPokemon(PlayerBoard ownerBoard, InPlayPokemon knockedOut) {
        if (knockedOut.getCardId() != null) {
            ownerBoard.getDiscardPile().add(knockedOut.getCardId());
        }
        if (knockedOut.getAttachedTool() != null) {
            ownerBoard.getDiscardPile().add(knockedOut.getAttachedTool());
        }
    }

    private int takePrizes(PlayerBoard prizeTakerBoard, int prizesToTake) {
        int taken = 0;
        while (taken < prizesToTake && prizeTakerBoard.getPrizesCount() > 0) {
            if (!prizeTakerBoard.getPrizes().isEmpty()) {
                prizeTakerBoard.getHand().add(prizeTakerBoard.getPrizes().remove(0));
            }
            prizeTakerBoard.setPrizesCount(prizeTakerBoard.getPrizesCount() - 1);
            taken++;
        }
        return taken;
    }

    private void removeStatus(
        GameContext ctx,
        Long playerId,
        InPlayPokemon pokemon,
        StatusCondition condition
    ) {
        pokemon.getStatusConditions().remove(condition);
        publishStatusRemoved(ctx, playerId, pokemon, condition);
    }

    private void publishStatusApplied(GameContext ctx, InPlayPokemon target, StatusCondition condition) {
        if (ctx == null) {
            return;
        }
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(STATUS_APPLIED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "targetInstanceId", target.getInstanceId(),
                "pokemonName", safeName(target),
                "condition", condition.name()
            ))
            .build());
    }

    private void publishStatusRemoved(
        GameContext ctx,
        Long playerId,
        InPlayPokemon pokemon,
        StatusCondition condition
    ) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(STATUS_REMOVED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", playerId,
                "targetInstanceId", pokemon.getInstanceId(),
                "pokemonName", safeName(pokemon),
                "condition", condition.name()
            ))
            .build());
    }

    private void publishBetweenTurnsDamage(
        GameContext ctx,
        Long playerId,
        InPlayPokemon pokemon,
        StatusCondition source,
        int amount
    ) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(BETWEEN_TURNS_DAMAGE)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", playerId,
                "targetInstanceId", pokemon.getInstanceId(),
                "pokemonName", safeName(pokemon),
                "source", source.name(),
                "amount", amount
            ))
            .build());
    }

    private void publishCoinFlip(
        GameContext ctx,
        Long playerId,
        InPlayPokemon pokemon,
        StatusCondition source,
        CoinResult result
    ) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIP)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", playerId,
                "targetInstanceId", pokemon.getInstanceId(),
                "source", source.name(),
                "result", result.name()
            ))
            .build());
    }

    private void publishPokemonKnockedOut(
        GameContext ctx,
        Long ownerId,
        InPlayPokemon knockedOut,
        int prizesToTake
    ) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(POKEMON_KO)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "pokemonId", safeValue(knockedOut.getCardId()),
                "targetInstanceId", knockedOut.getInstanceId(),
                "ownerId", ownerId,
                "prizesToTake", prizesToTake
            ))
            .build());
    }

    private void publishPrizeTaken(GameContext ctx, Long playerId, int count, int prizesRemaining) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(PRIZE_TAKEN)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", playerId,
                "count", count,
                "prizesRemaining", prizesRemaining
            ))
            .build());
    }

    private String safeName(InPlayPokemon pokemon) {
        return pokemon.getName() == null ? "" : pokemon.getName();
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
