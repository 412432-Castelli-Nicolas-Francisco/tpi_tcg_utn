package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Validates whether a set of attached energy cards can afford an attack or retreat cost.
 * All logic is driven by EnergyProfile — no card IDs are hardcoded here.
 * Pure POJO per POJO_REGISTRY.
 */
public class EnergyRequirementValidator {

    public static final String COLORLESS = "Colorless";

    /** Card IDs kept as constants for use in tests that set up fixture data. */
    public static final String DOUBLE_COLORLESS_ENERGY_ID = "xy1-130";
    public static final String RAINBOW_ENERGY_ID = "xy1-131";

    /**
     * Returns true if the attached energies can cover the given cost list.
     * Specific (non-Colorless) costs are paid first; Colorless costs are paid last.
     */
    public boolean canAfford(
            List<String> attackCost,
            List<String> attachedEnergyCardIds,
            Map<String, EnergyProfile> profileLookup) {

        if (attackCost == null || attackCost.isEmpty()) {
            return true;
        }
        EnergyPool pool = expand(attachedEnergyCardIds, profileLookup);

        for (String required : attackCost) {
            if (isColorless(required)) {
                continue;
            }
            if (!pool.consumeSpecific(required)) {
                return false;
            }
        }

        long colorlessCost = attackCost.stream().filter(this::isColorless).count();
        return pool.totalRemaining() >= colorlessCost;
    }

    /**
     * Returns the number of unpaid cost slots for {@code attackCost} given the energies currently
     * attached. 0 means the attack is fully payable. Used by bot strategies to decide whether
     * attaching a candidate energy strictly progresses an attack's payment (i.e. shortfall drops).
     *
     * <p>Same payment order as {@link #canAfford}: specific (non-Colorless) costs first, then
     * Colorless from whatever remains in the pool.
     */
    public int unmetCostCount(
            List<String> attackCost,
            List<String> attachedEnergyCardIds,
            Map<String, EnergyProfile> profileLookup) {

        if (attackCost == null || attackCost.isEmpty()) {
            return 0;
        }
        EnergyPool pool = expand(attachedEnergyCardIds, profileLookup);
        int unmet = 0;
        for (String required : attackCost) {
            if (isColorless(required)) {
                continue;
            }
            if (!pool.consumeSpecific(required)) {
                unmet++;
            }
        }
        long colorlessCost = attackCost.stream().filter(this::isColorless).count();
        int remaining = pool.totalRemaining();
        if (remaining < colorlessCost) {
            unmet += (int) (colorlessCost - remaining);
        }
        return unmet;
    }

    /**
     * Returns the number of energy units a single energy card provides (DCE = 2, all others = 1).
     */
    public int providedUnits(String energyCardId, Map<String, EnergyProfile> profileLookup) {
        EnergyProfile profile = profileLookup == null ? null : profileLookup.get(energyCardId);
        if (profile != null) {
            return profile.units();
        }
        return 1;
    }

    public boolean validateEnergyIndices(
            List<Integer> indices,
            int retreatCost,
            List<String> attachedEnergies,
            Map<String, EnergyProfile> profileLookup) {
        if (indices == null || indices.isEmpty()) {
            return retreatCost == 0;
        }
        Set<Integer> seen = new HashSet<>();
        for (int idx : indices) {
            if (idx < 0 || idx >= attachedEnergies.size() || !seen.add(idx)) {
                return false;
            }
        }
        int paidUnits = 0;
        for (int idx : indices) {
            paidUnits += providedUnits(attachedEnergies.get(idx), profileLookup);
        }
        return paidUnits >= retreatCost;
    }

    private EnergyPool expand(List<String> attachedEnergyCardIds, Map<String, EnergyProfile> profileLookup) {
        EnergyPool pool = new EnergyPool();
        if (attachedEnergyCardIds == null) {
            return pool;
        }
        for (String cardId : attachedEnergyCardIds) {
            EnergyProfile profile = profileLookup == null ? null : profileLookup.get(cardId);
            if (profile == null) {
                pool.add(COLORLESS, 1);
                continue;
            }
            if (profile.providesAny()) {
                pool.addRainbow(profile.units());
            } else if (!profile.provides().isEmpty()) {
                for (String type : profile.provides()) {
                    pool.add(type, 1);
                }
                // For multi-unit single-type cards that aren't DCE-style, add extra units
                if (profile.units() > profile.provides().size()) {
                    pool.add(COLORLESS, profile.units() - profile.provides().size());
                }
            } else {
                pool.add(COLORLESS, profile.units());
            }
        }
        return pool;
    }

    private boolean isColorless(String value) {
        return COLORLESS.equalsIgnoreCase(value);
    }

    private static final class EnergyPool {

        private final Map<String, Integer> typed = new HashMap<>();
        private int rainbow;

        void add(String type, int count) {
            String key = normalize(type);
            typed.merge(key, count, (a, b) -> a + b);
        }

        void addRainbow(int count) {
            rainbow += count;
        }

        boolean consumeSpecific(String type) {
            String key = normalize(type);
            int current = typed.getOrDefault(key, 0);
            if (current > 0) {
                typed.put(key, current - 1);
                return true;
            }
            if (rainbow > 0) {
                rainbow--;
                return true;
            }
            return false;
        }

        int totalRemaining() {
            int typedTotal = typed.values().stream().mapToInt(Integer::intValue).sum();
            return typedTotal + rainbow;
        }

        private String normalize(String type) {
            return type == null ? "" : type.toLowerCase(Locale.ROOT);
        }
    }
}
