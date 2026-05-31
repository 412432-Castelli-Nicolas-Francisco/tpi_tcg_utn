package ar.edu.utn.frc.tup.piii.game.engine.model.energy;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Parses energy_profile JSONB from Card entities into EnergyProfile POJOs.
 * Called ONCE per GameContext construction or restore — never in per-action runtime.
 * No Spring annotations — pure POJO per POJO_REGISTRY.
 */
public class EnergyProfileMapper {

    /**
     * Parses the energy_profile of a single card. Returns null for non-energy cards or cards
     * that have no energy_profile field.
     */
    public static EnergyProfile forCard(Card card) {
        if (card == null || card.getEnergyProfile() == null || card.getEnergyProfile().isNull()) {
            return null;
        }
        return parse(card.getEnergyProfile());
    }

    /**
     * Builds a lookup map of cardId → EnergyProfile for all energy cards in the given card lookup.
     * Cards without an energy_profile field (Pokemon, Trainers) are silently skipped.
     */
    public static Map<String, EnergyProfile> buildLookup(Map<String, Card> cardLookup) {
        if (cardLookup == null || cardLookup.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<String, EnergyProfile> result = new HashMap<>();
        for (Map.Entry<String, Card> entry : cardLookup.entrySet()) {
            Card card = entry.getValue();
            if (card == null || card.getEnergyProfile() == null || card.getEnergyProfile().isNull()) {
                continue;
            }
            EnergyProfile profile = parse(card.getEnergyProfile());
            if (profile != null) {
                result.put(entry.getKey(), profile);
            }
        }
        return result;
    }

    private static EnergyProfile parse(JsonNode node) {
        if (node == null || node.isNull() || !node.isObject()) {
            return null;
        }

        EnergyKind kind = EnergyKind.BASIC;
        String kindStr = node.path("kind").asText(null);
        if ("SPECIAL".equalsIgnoreCase(kindStr)) {
            kind = EnergyKind.SPECIAL;
        }

        List<String> provides = new ArrayList<>();
        JsonNode providesNode = node.path("provides");
        if (providesNode.isArray()) {
            for (JsonNode t : providesNode) {
                String val = t.asText(null);
                if (val != null && !val.isBlank()) {
                    provides.add(val);
                }
            }
        }

        int units = node.path("units").asInt(1);
        boolean attachToAny = node.path("attachToAny").asBoolean(false);
        boolean providesAny = node.path("providesAny").asBoolean(false);
        int onAttachDamage = node.path("onAttachDamage").asInt(0);

        return new EnergyProfile(kind, Collections.unmodifiableList(provides), units, attachToAny, providesAny, onAttachDamage);
    }
}
