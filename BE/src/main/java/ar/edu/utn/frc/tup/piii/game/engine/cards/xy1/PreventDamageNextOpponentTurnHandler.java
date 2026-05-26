package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

abstract class PreventDamageNextOpponentTurnHandler extends Xy1CardHandler {

    private final String cardId;
    private final String attackName;
    private final String effectMarker;
    private final String clearMarker;
    private final int maxPreventedDamage;
    private final CoinResult requiredFlip;

    protected PreventDamageNextOpponentTurnHandler(
        String cardId,
        String attackName,
        String effectMarker,
        String clearMarker,
        int maxPreventedDamage,
        CoinResult requiredFlip
    ) {
        this.cardId = cardId;
        this.attackName = attackName;
        this.effectMarker = effectMarker;
        this.clearMarker = clearMarker;
        this.maxPreventedDamage = maxPreventedDamage;
        this.requiredFlip = requiredFlip;
    }

    @Override
    public String getCardId() {
        return cardId;
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, attackName)) {
            return;
        }
        if (requiredFlip != null && flipCoin(ctx, attackName) != requiredFlip) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOpponentTurnMarker(ctx, owner, request.getAttacker(), effectMarker, clearMarker);
    }

    @Override
    public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
        if (request.getDefender() == null
            || !request.getDefender().getMarker().hasMarker(effectMarker, getCardId())) {
            return;
        }
        if (maxPreventedDamage < 0 || request.getCurrentDamage() <= maxPreventedDamage) {
            request.setCurrentDamage(0);
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOpponentTurnMarker(endCtx, ctx, effectMarker, clearMarker);
    }
}
