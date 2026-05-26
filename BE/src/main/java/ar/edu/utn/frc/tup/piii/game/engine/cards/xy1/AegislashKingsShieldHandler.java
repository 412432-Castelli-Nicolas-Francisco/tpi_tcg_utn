package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class AegislashKingsShieldHandler extends PreventDamageNextOpponentTurnHandler {

    private static final String ATTACK = "King's Shield";
    private static final String CANNOT_USE_ATTACK = "AEGISLASH_CANNOT_USE_KINGS_SHIELD";
    private static final String CLEAR_ONE = "CLEAR_AEGISLASH_KINGS_SHIELD_1";
    private static final String CLEAR_TWO = "CLEAR_AEGISLASH_KINGS_SHIELD_2";

    public AegislashKingsShieldHandler() {
        super("xy1-86", ATTACK, "AEGISLASH_KINGS_SHIELD", "CLEAR_AEGISLASH_KINGS_SHIELD", -1, null);
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        super.onAfterDamageApplied(request, ctx);
        if (!isThisAttack(request, ATTACK)) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOwnTurnMarker(owner, request.getAttacker(), CANNOT_USE_ATTACK, CLEAR_ONE, CLEAR_TWO);
    }

    @Override
    public void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {
        if (attackCtx.getPlayer().getActive() != null
            && attackCtx.getPlayer().getActive().getMarker().hasMarker(CANNOT_USE_ATTACK, getCardId())
            && ATTACK.equals(attackCtx.getAttackName())) {
            throw new GameActionBlockedException("King's Shield: this Pokemon cannot use King's Shield this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        super.onEndTurn(endCtx, ctx);
        clearNextOwnTurnMarker(endCtx, ctx, CANNOT_USE_ATTACK, CLEAR_ONE, CLEAR_TWO);
    }
}
