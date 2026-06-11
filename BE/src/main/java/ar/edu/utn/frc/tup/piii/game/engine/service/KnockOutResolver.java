package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.KnockOutContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.List;
import java.util.Map;
import java.util.Objects;

public class KnockOutResolver {

    private static final String POKEMON_KO = "POKEMON_KO";
    private static final String PRIZE_AVAILABLE = "PRIZE_AVAILABLE";
    private static final String PRIZE_TAKEN = "PRIZE_TAKEN";
    private static final String ACTIVE_REPLACEMENT_REQUIRED = "ACTIVE_REPLACEMENT_REQUIRED";

    private final VictoryConditionChecker victoryConditionChecker;
    private final CardHandlerRegistry registry;

    public KnockOutResolver(VictoryConditionChecker victoryConditionChecker, CardHandlerRegistry registry) {
        this.victoryConditionChecker = Objects.requireNonNull(victoryConditionChecker);
        this.registry = Objects.requireNonNull(registry);
    }

    /**
     * Used by between-turns damage (poison/burn): takes prizes immediately without pausing for player input.
     */
    public boolean resolveIfKnockedOutImmediate(GameContext context, InPlayPokemon target, InPlayPokemon attacker) {
        return resolveIfKnockedOut(context, target, attacker, true);
    }

    public boolean resolveIfKnockedOut(GameContext context, InPlayPokemon target, InPlayPokemon attacker) {
        return resolveIfKnockedOut(context, target, attacker, false);
    }

    private boolean resolveIfKnockedOut(GameContext context, InPlayPokemon target, InPlayPokemon attacker,
                                        boolean autoTakePrize) {
        if (context == null || context.getBoard() == null || target == null || target.getCurrentHp() > 0) {
            return false;
        }

        PlayerBoard ownerBoard = findOwnerBoard(context, target);
        if (ownerBoard == null) {
            return false;
        }
        PlayerBoard prizeTakerBoard = context.getOpponentBoard(ownerBoard.getUserId());
        boolean wasActive = ownerBoard.getActive() != null
            && Objects.equals(ownerBoard.getActive().getInstanceId(), target.getInstanceId());
        int prizesToTake = target.isEx() || target.isMega() ? 2 : 1;
        int koExperience = target.isMega() ? 5 : 2;
        context.getKoExperienceByPlayerId().merge(prizeTakerBoard.getUserId(), koExperience, Integer::sum);

        removeFromPlay(ownerBoard, target);
        discardKnockedOutPokemon(ownerBoard, target);
        registry.getHandler(target.getCardId()).onKnockedOut(new KnockOutContext(target, attacker, context), context);

        publishPokemonKnockedOut(context, ownerBoard.getUserId(), target, prizesToTake);

        boolean noBenchAfterKO = wasActive && ownerBoard.getBench().isEmpty();
        if (autoTakePrize || noBenchAfterKO) {
            int taken = takePrizesNow(prizeTakerBoard, prizesToTake);
            if (taken > 0) {
                publishPrizeTaken(context, prizeTakerBoard.getUserId(), taken, prizeTakerBoard.getPrizesCount());
            }
            victoryConditionChecker.checkPrizesWon(context, prizeTakerBoard.getUserId());
            if (context.isFinished()) {
                return true;
            }

            if (wasActive) {
                if (ownerBoard.getBench().isEmpty()) {
                    victoryConditionChecker.checkNoPokemon(context, ownerBoard.getUserId());
                } else {
                    requestReplacement(context, ownerBoard.getUserId());
                }
            }
        } else {
            schedulePrizeTaking(context, prizeTakerBoard, prizesToTake);
            // Bench is guaranteed non-empty here (otherwise noBenchAfterKO forced the immediate
            // branch above), so the only thing left to decide is whether the game ends once the
            // pending prize is taken. Defer the prompt until that's known so "select active" can't
            // race "You Win" (AwaitPrizeState resolves this after checkPrizesWon).
            if (wasActive) {
                context.setPendingReplacementPlayerId(ownerBoard.getUserId());
            }
        }
        return true;
    }

    private PlayerBoard findOwnerBoard(GameContext context, InPlayPokemon target) {
        for (PlayerBoard board : List.of(context.getBoard().getPlayer1Board(), context.getBoard().getPlayer2Board())) {
            if (board == null) {
                continue;
            }
            if (board.getActive() != null
                && Objects.equals(board.getActive().getInstanceId(), target.getInstanceId())) {
                return board;
            }
            boolean inBench = board.getBench().stream()
                .anyMatch(pokemon -> Objects.equals(pokemon.getInstanceId(), target.getInstanceId()));
            if (inBench) {
                return board;
            }
        }
        return null;
    }

    private void removeFromPlay(PlayerBoard ownerBoard, InPlayPokemon target) {
        if (ownerBoard.getActive() != null
            && Objects.equals(ownerBoard.getActive().getInstanceId(), target.getInstanceId())) {
            ownerBoard.setActive(null);
            return;
        }
        ownerBoard.getBench().removeIf(pokemon -> Objects.equals(pokemon.getInstanceId(), target.getInstanceId()));
    }

    private void discardKnockedOutPokemon(PlayerBoard ownerBoard, InPlayPokemon knockedOut) {
        ownerBoard.getDiscardPile().addAll(knockedOut.getAttachedEnergies());
        if (knockedOut.getAttachedTool() != null) {
            ownerBoard.getDiscardPile().add(knockedOut.getAttachedTool());
        }
        if (knockedOut.getCardId() != null) {
            ownerBoard.getDiscardPile().add(knockedOut.getCardId());
        }
    }

    private int takePrizesNow(PlayerBoard prizeTakerBoard, int prizesToTake) {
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

    private void publishPrizeTaken(GameContext context, Long playerId, int count, int prizesRemaining) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(PRIZE_TAKEN)
            .gameId(context.getGameId())
            .payload(Map.of(
                "playerId", playerId,
                "count", count,
                "prizesRemaining", prizesRemaining
            ))
            .build());
    }

    private void schedulePrizeTaking(GameContext context, PlayerBoard prizeTakerBoard, int prizesToTake) {
        int available = Math.min(prizesToTake, prizeTakerBoard.getPrizesCount());
        if (available <= 0) {
            return;
        }
        context.setAwaitingPrize(true);
        context.setAwaitingPrizePlayerId(prizeTakerBoard.getUserId());
        context.setPendingPrizesCount(available);
        context.enqueueEvent(GameEvent.builder()
            .eventType(PRIZE_AVAILABLE)
            .gameId(context.getGameId())
            .payload(Map.of(
                "playerId", prizeTakerBoard.getUserId(),
                "count", available
            ))
            .build());
    }

    private void publishPokemonKnockedOut(
        GameContext context,
        Long ownerId,
        InPlayPokemon knockedOut,
        int prizesToTake
    ) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(POKEMON_KO)
            .gameId(context.getGameId())
            .payload(Map.of(
                "pokemonId", safeValue(knockedOut.getCardId()),
                "targetInstanceId", knockedOut.getInstanceId(),
                "ownerId", ownerId,
                "prizesToTake", prizesToTake
            ))
            .build());
    }

    private void requestReplacement(GameContext context, Long playerId) {
        context.setAwaitingReplacement(true);
        context.setAwaitingReplacementPlayerId(playerId);
        publishReplacementRequired(context, playerId);
    }

    private void publishReplacementRequired(GameContext context, Long playerId) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(ACTIVE_REPLACEMENT_REQUIRED)
            .gameId(context.getGameId())
            .payload(Map.of("playerId", playerId))
            .build());
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
