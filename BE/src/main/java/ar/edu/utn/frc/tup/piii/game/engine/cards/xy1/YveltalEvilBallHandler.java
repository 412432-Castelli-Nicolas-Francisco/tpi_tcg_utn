package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;

import java.util.Map;

public class YveltalEvilBallHandler extends Xy1CardHandler {

    private static final String ATTACK = "Evil Ball";
    private static final String APPLIED_KEY = "YVELTAL_EVIL_BALL_APPLIED";
    private static final int DAMAGE_PER_ENERGY = 20;

    private final String cardId;
    private final EnergyRequirementValidator energyValidator = new EnergyRequirementValidator();

    public YveltalEvilBallHandler(String cardId) {
        this.cardId = cardId;
    }

    @Override
    public String getCardId() {
        return cardId;
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, ATTACK)
            || request.getExtra() == null
            || request.getExtra().putIfAbsent(APPLIED_KEY, Boolean.TRUE) != null) {
            return;
        }
        int units = energyUnits(request.getAttacker(), ctx) + energyUnits(request.getDefender(), ctx);
        request.setBonusDamage(request.getBonusDamage() + DAMAGE_PER_ENERGY * units);
        request.getExtra().put("narrationSourceKey", "ENERGY_BONUS_BOTH_ACTIVE");
        request.getExtra().put("narrationCount", units);
        request.getExtra().put("narrationUnitAmount", DAMAGE_PER_ENERGY);
    }

    private int energyUnits(InPlayPokemon pokemon, GameContext ctx) {
        if (pokemon == null || pokemon.getAttachedEnergies() == null) {
            return 0;
        }
        Map<String, EnergyProfile> profiles = ctx == null ? Map.of() : ctx.getEnergyProfileLookup();
        return pokemon.getAttachedEnergies().stream()
            .mapToInt(cardId -> energyValidator.providedUnits(cardId, profiles))
            .sum();
    }
}
