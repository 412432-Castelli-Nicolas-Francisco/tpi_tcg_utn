package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class ArbokGastroAcidHandler extends Xy1CardHandler {

    private static final String EFFECT = "ARBOK_GASTRO_ACID";
    private static final String CLEAR_ONE = "CLEAR_ARBOK_GASTRO_ACID_1";
    private static final String CLEAR_TWO = "CLEAR_ARBOK_GASTRO_ACID_2";

    @Override
    public String getCardId() {
        return "xy1-48";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Gastro Acid")) {
            return;
        }
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOwnTurnMarker(owner, request.getDefender(), EFFECT, CLEAR_ONE, CLEAR_TWO);
    }

    @Override
    public void onBeforeUseAbility(UseAbilityContext abilityCtx, GameContext ctx) {
        if (abilityCtx.getPokemon() != null && abilityCtx.getPokemon().getMarker().hasMarker(EFFECT, getCardId())) {
            throw new GameActionBlockedException("Gastro Acid: this Pokemon has no Abilities.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        clearNextOwnTurnMarker(endCtx, ctx, EFFECT, CLEAR_ONE, CLEAR_TWO);
    }
}
