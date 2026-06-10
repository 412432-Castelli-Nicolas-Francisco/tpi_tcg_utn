package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.List;
import java.util.Map;
import java.util.Objects;

abstract class Xy1CardHandler implements CardHandler {

    protected static final String COIN_FLIP = "COIN_FLIP";

    protected boolean isThisAttack(AttackRequest request, String attackName) {
        return request != null
            && Objects.equals(getCardId(), request.getAttackerCardId())
            && request.getAttack() != null
            && Objects.equals(attackName, request.getAttack().getName());
    }

    protected boolean isAttackByCard(AttackRequest request, String cardId, String attackName) {
        return request != null
            && Objects.equals(cardId, request.getAttackerCardId())
            && request.getAttack() != null
            && Objects.equals(attackName, request.getAttack().getName());
    }

    protected boolean hasCard(InPlayPokemon pokemon, String cardId) {
        return pokemon != null && Objects.equals(cardId, pokemon.getCardId());
    }

    protected PlayerBoard findOwnerOfCard(GameContext ctx, String cardId) {
        if (ctx == null || ctx.getBoard() == null) {
            return null;
        }
        for (PlayerBoard board : boards(ctx)) {
            if (board == null) {
                continue;
            }
            for (InPlayPokemon pokemon : board.getAllPokemonInPlay()) {
                if (hasCard(pokemon, cardId)) {
                    return board;
                }
            }
        }
        return null;
    }

    protected PlayerBoard findOwnerOfPokemon(GameContext ctx, InPlayPokemon target) {
        if (ctx == null || ctx.getBoard() == null || target == null) {
            return null;
        }
        for (PlayerBoard board : boards(ctx)) {
            if (board == null) {
                continue;
            }
            for (InPlayPokemon pokemon : board.getAllPokemonInPlay()) {
                if (Objects.equals(pokemon.getInstanceId(), target.getInstanceId())) {
                    return board;
                }
            }
        }
        return null;
    }

    protected PlayerBoard opponentOf(GameContext ctx, PlayerBoard board) {
        if (ctx == null || board == null || board.getUserId() == null) {
            return null;
        }
        return ctx.getOpponentBoard(board.getUserId());
    }

    protected boolean isActive(PlayerBoard board, String cardId) {
        return board != null && hasCard(board.getActive(), cardId);
    }

    protected void addNextOpponentTurnMarker(
        GameContext ctx,
        PlayerBoard owner,
        InPlayPokemon target,
        String effectMarker,
        String clearMarker
    ) {
        if (ctx == null || owner == null || target == null) {
            return;
        }
        PlayerBoard opponent = opponentOf(ctx, owner);
        if (opponent == null) {
            return;
        }
        target.getMarker().addMarker(effectMarker, getCardId());
        opponent.getMarker().addMarker(clearMarker, getCardId());
    }

    protected void clearNextOpponentTurnMarker(
        EndTurnContext endCtx,
        GameContext ctx,
        String effectMarker,
        String clearMarker
    ) {
        PlayerBoard endingBoard = boardForEndTurn(endCtx, ctx);
        if (endingBoard == null || !endingBoard.getMarker().hasMarker(clearMarker, getCardId())) {
            return;
        }
        endingBoard.getMarker().removeMarker(clearMarker, getCardId());
        PlayerBoard owner = opponentOf(ctx, endingBoard);
        if (owner != null) {
            owner.getAllPokemonInPlay()
                .forEach(pokemon -> pokemon.getMarker().removeMarker(effectMarker, getCardId()));
        }
    }

    protected void clearNextOpponentTurnMarkerFromEndingBoard(
        EndTurnContext endCtx,
        GameContext ctx,
        String effectMarker,
        String clearMarker
    ) {
        PlayerBoard endingBoard = boardForEndTurn(endCtx, ctx);
        if (endingBoard == null || !endingBoard.getMarker().hasMarker(clearMarker, getCardId())) {
            return;
        }
        endingBoard.getMarker().removeMarker(clearMarker, getCardId());
        endingBoard.getAllPokemonInPlay()
            .forEach(pokemon -> pokemon.getMarker().removeMarker(effectMarker, getCardId()));
    }

    protected void addNextOwnTurnMarker(
        PlayerBoard owner,
        InPlayPokemon target,
        String effectMarker,
        String clearOneMarker,
        String clearTwoMarker
    ) {
        if (owner == null || target == null) {
            return;
        }
        target.getMarker().addMarker(effectMarker, getCardId());
        owner.getMarker().addMarker(clearOneMarker, getCardId());
        owner.getMarker().addMarker(clearTwoMarker, getCardId());
    }

    protected void clearNextOwnTurnMarker(
        EndTurnContext endCtx,
        GameContext ctx,
        String effectMarker,
        String clearOneMarker,
        String clearTwoMarker
    ) {
        PlayerBoard endingBoard = boardForEndTurn(endCtx, ctx);
        if (endingBoard == null) {
            return;
        }
        if (endingBoard.getMarker().hasMarker(clearOneMarker, getCardId())) {
            endingBoard.getMarker().removeMarker(clearOneMarker, getCardId());
            return;
        }
        if (endingBoard.getMarker().hasMarker(clearTwoMarker, getCardId())) {
            endingBoard.getMarker().removeMarker(clearTwoMarker, getCardId());
            clearMarkerFromAllPokemon(ctx, effectMarker);
        }
    }

    protected PlayerBoard boardForEndTurn(EndTurnContext endCtx, GameContext ctx) {
        if (endCtx == null || ctx == null || endCtx.getOwner() == null) {
            return null;
        }
        return ctx.getPlayerBoard(endCtx.getOwner());
    }

    protected void clearMarkerFromAllPokemon(GameContext ctx, String marker) {
        if (ctx == null || ctx.getBoard() == null) {
            return;
        }
        for (PlayerBoard board : boards(ctx)) {
            if (board == null) {
                continue;
            }
            board.getAllPokemonInPlay()
                .forEach(pokemon -> pokemon.getMarker().removeMarker(marker, getCardId()));
        }
    }

    protected CoinResult flipCoin(GameContext ctx, String attackName) {
        CoinResult result = ctx != null && ctx.getRandomizer() != null
            ? ctx.getRandomizer().flipCoin()
            : CoinResult.HEADS;
        if (ctx != null) {
            java.util.HashMap<String, Object> payload = new java.util.HashMap<>();
            payload.put("context", "ATTACK_EFFECT");
            payload.put("reason", "XY1_HANDLER");
            payload.put("attackName", attackName);
            payload.put("cardId", getCardId());
            payload.put("result", result.name());
            ctx.enqueueEvent(GameEvent.builder()
                .eventType(COIN_FLIP)
                .gameId(ctx.getGameId())
                .payload(payload)
                .build());
        }
        return result;
    }

    protected boolean hasFairyEnergy(InPlayPokemon pokemon, GameContext ctx) {
        if (pokemon == null) {
            return false;
        }
        for (String energy : pokemon.getAttachedEnergies()) {
            if ("Fairy".equalsIgnoreCase(energy) || "Fairy Energy".equalsIgnoreCase(energy)) {
                return true;
            }
            Card card = ctx == null ? null : ctx.getCardLookup().get(energy);
            if (card != null && card.getTypes() != null
                && card.getTypes().stream().anyMatch("Fairy"::equalsIgnoreCase)) {
                return true;
            }
        }
        return false;
    }

    private List<PlayerBoard> boards(GameContext ctx) {
        return List.of(ctx.getBoard().getPlayer1Board(), ctx.getBoard().getPlayer2Board());
    }
}
