package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class SimisageTormentHandler extends Xy1CardHandler {

    private static final String EFFECT_PREFIX = "SIMISAGE_TORMENT:";
    private static final String CLEAR = "CLEAR_SIMISAGE_TORMENT";

    @Override
    public String getCardId() {
        return "xy1-11";
    }

    @Override
    public void onAfterDamageApplied(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, "Torment") || request.getDefender().getAttacks().isEmpty()) {
            return;
        }
        AttackDefinition blockedAttack = request.getDefender().getAttacks().get(0);
        PlayerBoard owner = findOwnerOfPokemon(ctx, request.getAttacker());
        addNextOpponentTurnMarker(ctx, owner, request.getDefender(),
            EFFECT_PREFIX + blockedAttack.getName(), CLEAR);
    }

    @Override
    public void onBeforeAttackDeclared(AttackValidationContext attackCtx, GameContext ctx) {
        if (attackCtx.getPlayer().getActive() != null
            && attackCtx.getPlayer().getActive().getMarker().hasMarker(EFFECT_PREFIX + attackCtx.getAttackName(), getCardId())) {
            throw new GameActionBlockedException("Torment: this Pokemon cannot use the chosen attack this turn.");
        }
    }

    @Override
    public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
        PlayerBoard endingBoard = boardForEndTurn(endCtx, ctx);
        if (endingBoard == null || !endingBoard.getMarker().hasMarker(CLEAR, getCardId())) {
            return;
        }
        endingBoard.getMarker().removeMarker(CLEAR, getCardId());
        PlayerBoard owner = opponentOf(ctx, endingBoard);
        if (owner != null) {
            owner.getAllPokemonInPlay()
                .forEach(pokemon -> pokemon.getMarker().getMarkers()
                    .removeIf(marker -> marker.name().startsWith(EFFECT_PREFIX)
                        && getCardId().equals(marker.sourceCardId())));
        }
    }
}
