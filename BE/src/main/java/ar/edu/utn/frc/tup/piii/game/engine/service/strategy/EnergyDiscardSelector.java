package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

final class EnergyDiscardSelector {

    private EnergyDiscardSelector() {
    }

    static List<String> discardMatching(
            List<String> attached,
            int count,
            boolean discardAll,
            String energyType,
            Map<String, EnergyProfile> profileLookup) {
        List<String> discarded = new ArrayList<>();
        if (attached == null || attached.isEmpty()) {
            return discarded;
        }
        if (!discardAll && count <= 0) {
            return discarded;
        }

        String normalizedType = normalize(energyType);
        boolean anyType = normalizedType.isEmpty() || "any".equals(normalizedType);
        Iterator<String> iterator = attached.iterator();
        while (iterator.hasNext() && (discardAll || discarded.size() < count)) {
            String cardId = iterator.next();
            if (!anyType && !matchesType(cardId, normalizedType, profileLookup)) {
                continue;
            }
            iterator.remove();
            discarded.add(cardId);
        }
        return discarded;
    }

    private static boolean matchesType(
            String cardId,
            String normalizedType,
            Map<String, EnergyProfile> profileLookup) {
        EnergyProfile profile = profileLookup == null ? null : profileLookup.get(cardId);
        if (profile == null) {
            return false;
        }
        if (profile.providesAny()) {
            return true;
        }
        if (profile.provides() == null) {
            return false;
        }
        return profile.provides().stream()
            .map(EnergyDiscardSelector::normalize)
            .anyMatch(normalizedType::equals);
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
}
