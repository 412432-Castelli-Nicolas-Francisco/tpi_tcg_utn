package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;

import java.util.List;
import java.util.Locale;

/**
 * "This attack does X more damage for each [type] Energy attached to this Pokémon."
 * Counts attached energy of the configured type (or any if energyType=ANY) and
 * adds perEnergy * count to bonusDamage.
 */
public class DamagePerOwnEnergyStrategy implements AttackEffectStrategy {

    @Override public EffectType type() { return EffectType.DAMAGE_PER_OWN_ENERGY; }

    @Override
    public void apply(EffectContext ctx) {
        InPlayPokemon attacker = ctx.attacker();
        if (attacker == null) return;
        int perEnergy = ctx.params().path("perEnergy").asInt(0);
        String typeFilter = ctx.params().path("energyType").asText("ANY");
        List<String> energies = attacker.getAttachedEnergies();
        if (energies == null || energies.isEmpty() || perEnergy <= 0) return;

        long count;
        if ("ANY".equalsIgnoreCase(typeFilter)) {
            count = energies.size();
        } else {
            String needle = typeFilter.toLowerCase(Locale.ROOT);
            // Energy card ids are like "xy1-130" (Double Colorless), so name match is
            // approximate. We treat the cardId substring as the type proxy until the
            // EnergyProfile system gets richer. ANY remains the safe default.
            count = energies.stream().filter(e -> e != null && e.toLowerCase(Locale.ROOT).contains(needle)).count();
        }
        // Pre-damage formula uses bonusDamage. For TIMES attacks (e.g. "20 damage times
        // the amount of Energy attached") the bonus IS the multiplier (the count), since
        // AttackRequest#damageBeforeWeaknessAndResistance already does baseDamage * bonusDamage.
        // For PLUS attacks ("X more damage for each energy") the bonus is the additive perEnergy*count.
        boolean isTimes = ctx.request().getAttack() != null
            && ctx.request().getAttack().getDamageType() != null
            && ctx.request().getAttack().getDamageType().name().equals("TIMES");
        if (isTimes) {
            ctx.request().setBonusDamage((int) count);
        } else {
            ctx.request().setBonusDamage((int) (ctx.request().getBonusDamage() + perEnergy * count));
        }
        ctx.request().getExtra().put("narrationSourceKey", "ENERGY_BONUS_OWN");
        ctx.request().getExtra().put("narrationCount", (int) count);
        ctx.request().getExtra().put("narrationUnitAmount", perEnergy);
    }
}
