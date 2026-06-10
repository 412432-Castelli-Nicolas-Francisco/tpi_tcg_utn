package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;

public class ShadowCircleHandler extends Xy1CardHandler {

    @Override
    public String getCardId() {
        return "xy1-126";
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (request == null || request.getDefender() == null || request.isIgnoreWeakness()) {
            return;
        }
        if (hasDarknessEnergy(request.getDefender(), ctx)) {
            request.setIgnoreWeakness(true);
        }
    }

    private boolean hasDarknessEnergy(InPlayPokemon pokemon, GameContext ctx) {
        if (pokemon == null) return false;
        for (String energy : pokemon.getAttachedEnergies()) {
            if ("Darkness".equalsIgnoreCase(energy) || "Darkness Energy".equalsIgnoreCase(energy)) {
                return true;
            }
            Card card = ctx == null ? null : ctx.getCardLookup().get(energy);
            if (card != null && card.getTypes() != null
                && card.getTypes().stream().anyMatch("Darkness"::equalsIgnoreCase)) {
                return true;
            }
        }
        return false;
    }
}
