package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlaySupporterContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class KrookodileBotherHandler extends Xy1CardHandler {

    private static final String EFFECT = "KROOKODILE_BOTHER";
    private static final String CLEAR = "CLEAR_KROOKODILE_BOTHER";

    @Override
    public String getCardId() {
        return "xy1-71";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Bother") || flipCoin(ctx, "Bother") != CoinResult.HEADS) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        PlayerBoard opponent = opponentOf(ctx, owner);
        if (opponent != null) {
            opponent.getMarker().addMarker(EFFECT, getCardId());
            opponent.getMarker().addMarker(CLEAR, getCardId());
        }
    }

    @Override
    public void onBeforePlaySupporter(PlaySupporterContext supporterCtx, GameContext ctx) {
        if (supporterCtx.getPlayer().getMarker().hasMarker(EFFECT, getCardId())) {
            throw new GameActionBlockedException("Bother: player cannot play Supporter cards this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        PlayerBoard endingBoard = boardForEndTurn(endCtx, ctx);
        if (endingBoard != null && endingBoard.getMarker().hasMarker(CLEAR, getCardId())) {
            endingBoard.getMarker().removeMarker(EFFECT, getCardId());
            endingBoard.getMarker().removeMarker(CLEAR, getCardId());
        }
    }
}
