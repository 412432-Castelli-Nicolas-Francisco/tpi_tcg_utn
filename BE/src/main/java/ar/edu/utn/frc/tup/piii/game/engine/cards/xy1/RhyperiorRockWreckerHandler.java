package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class RhyperiorRockWreckerHandler extends Xy1CardHandler {

    private static final String ATTACK = "Rock Wrecker";
    private static final String CANNOT_ATTACK = "RHYPERIOR_CANNOT_ATTACK";
    private static final String CLEAR_ONE = "CLEAR_RHYPERIOR_CANNOT_ATTACK_1";
    private static final String CLEAR_TWO = "CLEAR_RHYPERIOR_CANNOT_ATTACK_2";

    @Override
    public String getCardId() {
        return "xy1-62";
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, ATTACK)) {
            return;
        }
        request.setIgnoreWeakness(true);
        request.setIgnoreResistance(true);
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, ATTACK)) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOwnTurnMarker(owner, request.getAttacker(), CANNOT_ATTACK, CLEAR_ONE, CLEAR_TWO);
    }

    @Override
    public void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {
        if (attackCtx.getPlayer().getActive() != null
            && attackCtx.getPlayer().getActive().getMarker().hasMarker(CANNOT_ATTACK, getCardId())) {
            throw new GameActionBlockedException("Rock Wrecker: this Pokemon cannot attack this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOwnTurnMarker(endCtx, ctx, CANNOT_ATTACK, CLEAR_ONE, CLEAR_TWO);
    }
}
