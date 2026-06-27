package ar.edu.utn.frc.tup.piii.game.engine.cards;

import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

public class CardHandlerRegistry {

    private final Map<String, List<CardHandler>> handlersByCardId;

    public CardHandlerRegistry(List<CardHandler> allHandlers) {
        this.handlersByCardId = allHandlers.stream()
            .filter(h -> h.getCardId() != null && !h.getCardId().isBlank())
            .collect(Collectors.groupingBy(CardHandler::getCardId));
    }

    public CardHandler getHandler(String cardId) {
        List<CardHandler> handlers = handlersByCardId.get(cardId);
        return handlers == null || handlers.isEmpty() ? NoOpCardHandler.INSTANCE : handlers.get(0);
    }

    /**
     * Returns active handlers in stable order: attacker board first, then defender board.
     * Includes active, bench, active stadium and attached tools.
     * NoOp handlers are filtered out.
     */
    public List<CardHandler> getActiveHandlers(GameBoard board) {
        return distinctByIdentity(board.getAllCardsInPlay().stream()
            .flatMap(cardId -> getHandlers(cardId).stream())
            .filter(h -> !(h instanceof NoOpCardHandler))
            .collect(Collectors.toList()));
    }

    /**
     * Returns active handlers for a given player board first, then the opponent board.
     * Enables attacker-before-defender ordering when the current player is known.
     */
    public List<CardHandler> getActiveHandlersOrdered(GameBoard board, Long activePlayerId) {
        List<String> orderedIds = new ArrayList<>();
        PlayerBoard attacker = safeGetBoard(board, activePlayerId);
        PlayerBoard defender = safeGetOpponentBoard(board, activePlayerId);
        if (attacker != null) {
            collectCardIds(attacker, orderedIds);
        }
        if (defender != null) {
            collectCardIds(defender, orderedIds);
        }
        if (board.getActiveStadiumCardId() != null) {
            orderedIds.add(board.getActiveStadiumCardId());
        }
        return distinctByIdentity(orderedIds.stream()
            .flatMap(cardId -> getHandlers(cardId).stream())
            .filter(h -> !(h instanceof NoOpCardHandler))
            .collect(Collectors.toList()));
    }

    private List<CardHandler> distinctByIdentity(List<CardHandler> handlers) {
        Set<CardHandler> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        return handlers.stream().filter(seen::add).toList();
    }

    private List<CardHandler> getHandlers(String cardId) {
        return handlersByCardId.getOrDefault(cardId, List.of(NoOpCardHandler.INSTANCE));
    }

    private void collectCardIds(PlayerBoard pb, List<String> out) {
        if (pb.getActive() != null) {
            out.add(pb.getActive().getCardId());
            if (pb.getActive().getAttachedTool() != null) {
                out.add(pb.getActive().getAttachedTool());
            }
        }
        for (InPlayPokemon bench : pb.getBench()) {
            out.add(bench.getCardId());
            if (bench.getAttachedTool() != null) {
                out.add(bench.getAttachedTool());
            }
        }
    }

    private PlayerBoard safeGetBoard(GameBoard board, Long playerId) {
        try {
            return board.getBoard(playerId);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private PlayerBoard safeGetOpponentBoard(GameBoard board, Long playerId) {
        try {
            return board.getOpponentBoard(playerId);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
