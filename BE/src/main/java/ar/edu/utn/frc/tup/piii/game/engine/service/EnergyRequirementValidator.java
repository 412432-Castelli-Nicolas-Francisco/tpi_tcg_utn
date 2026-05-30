package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class EnergyRequirementValidator {

    public static final String DOUBLE_COLORLESS_ENERGY_ID = "xy1-130";
    public static final String RAINBOW_ENERGY_ID = "xy1-131";
    public static final String COLORLESS = "Colorless";

    public boolean canAfford(List<String> attackCost, List<String> attachedEnergyCardIds, Map<String, Card> cardLookup) {
        EnergyPool pool = expand(attachedEnergyCardIds, cardLookup);
        if (attackCost == null || attackCost.isEmpty()) {
            return true;
        }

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

    public int providedUnits(String energyCardId, Map<String, Card> cardLookup) {
        if (DOUBLE_COLORLESS_ENERGY_ID.equals(energyCardId)) {
            return 2;
        }
        return 1;
    }

    public boolean validateEnergyIndices(
            List<Integer> indices,
            int retreatCost,
            List<String> attachedEnergies,
            Map<String, Card> cardLookup) {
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
            paidUnits += providedUnits(attachedEnergies.get(idx), cardLookup);
        }
        return paidUnits >= retreatCost;
    }

    public String resolvePrimaryType(String energyCardId, Map<String, Card> cardLookup) {
        Card card = cardLookup == null ? null : cardLookup.get(energyCardId);
        if (card != null && card.getTypes() != null && !card.getTypes().isEmpty()) {
            return card.getTypes().get(0);
        }
        return energyCardId == null || energyCardId.isBlank() ? COLORLESS : energyCardId;
    }

    private EnergyPool expand(List<String> attachedEnergyCardIds, Map<String, Card> cardLookup) {
        EnergyPool pool = new EnergyPool();
        if (attachedEnergyCardIds == null) {
            return pool;
        }

        for (String energyCardId : attachedEnergyCardIds) {
            if (DOUBLE_COLORLESS_ENERGY_ID.equals(energyCardId)) {
                pool.add(COLORLESS, 2);
            } else if (RAINBOW_ENERGY_ID.equals(energyCardId)) {
                pool.addRainbow(1);
            } else {
                pool.add(resolvePrimaryType(energyCardId, cardLookup), 1);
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
            typed.merge(key, count, Integer::sum);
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
