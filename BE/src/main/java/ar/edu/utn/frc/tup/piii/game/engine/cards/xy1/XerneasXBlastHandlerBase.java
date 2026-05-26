package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

abstract class XerneasXBlastHandlerBase extends Xy1CardHandler {

    private static final String EFFECT = "XERNEAS_CANNOT_USE_X_BLAST";
    private static final String CLEAR_ONE = "CLEAR_XERNEAS_X_BLAST_1";
    private static final String CLEAR_TWO = "CLEAR_XERNEAS_X_BLAST_2";
    private final String cardId;

    protected XerneasXBlastHandlerBase(String cardId) {
        this.cardId = cardId;
    }

    @Override
    public String getCardId() {
        return cardId;
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "X Blast")) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOwnTurnMarker(owner, request.getAttacker(), EFFECT, CLEAR_ONE, CLEAR_TWO);
    }

    @Override
    public void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {
        if (attackCtx.getPlayer().getActive() != null
            && attackCtx.getPlayer().getActive().getMarker().hasMarker(EFFECT, getCardId())
            && "X Blast".equals(attackCtx.getAttackName())) {
            throw new GameActionBlockedException("X Blast: this Pokemon cannot use X Blast this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOwnTurnMarker(endCtx, ctx, EFFECT, CLEAR_ONE, CLEAR_TWO);
    }
}
