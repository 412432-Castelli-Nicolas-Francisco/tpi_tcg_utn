package ar.edu.utn.frc.tup.piii.game.engine.model;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class CardMapper {

    public InPlayPokemon toInPlay(Card card) {
        validateIsPokemon(card);
        int hp = parseHp(card.getHp());
        return InPlayPokemon.builder()
            .cardId(card.getId())
            .imageSmallUrl(card.getImageSmallUrl())
            .name(card.getName())
            .maxHp(hp)
            .currentHp(hp)
            .types(orEmpty(card.getTypes()))
            .weaknesses(parseWeaknesses(card.getWeaknesses()))
            .resistances(parseResistances(card.getResistances()))
            .retreatCost(orZero(card.getConvertedRetreatCost()))
            .attacks(parseAttacks(card.getAttacks()))
            .abilities(parseAbilities(card.getAbilities()))
            .evolvesFrom(card.getEvolvesFrom())
            .ex(hasSubtype(card, "EX"))
            .mega(hasSubtype(card, "MEGA"))
            .marker(new Marker())
            .build();
    }

    public DeckCardView toDeckView(Card card) {
        return new DeckCardView(
            card.getId(),
            card.getName(),
            card.getSupertype(),
            orEmpty(card.getSubtypes()),
            isBasicPokemon(card)
        );
    }

    private void validateIsPokemon(Card card) {
        String s = card.getSupertype();
        boolean ok = "Pokémon".equalsIgnoreCase(s) || "Pokemon".equalsIgnoreCase(s);
        if (!ok) {
            throw new IllegalArgumentException("Card is not a Pokemon");
        }
    }

    private boolean isBasicPokemon(Card card) {
        String s = card.getSupertype();
        return ("Pokémon".equalsIgnoreCase(s) || "Pokemon".equalsIgnoreCase(s))
            && hasSubtype(card, "Basic")
            && !hasSubtype(card, "Restored");
    }

    private boolean hasSubtype(Card card, String subtype) {
        return card.getSubtypes() != null
            && card.getSubtypes().stream().anyMatch(value -> subtype.equalsIgnoreCase(value));
    }

    private int parseHp(String hp) {
        if (hp == null || hp.isBlank()) {
            return 0;
        }
        return Integer.parseInt(hp.replaceAll("[^0-9]", ""));
    }

    private List<WeaknessRule> parseWeaknesses(JsonNode raw) {
        return parseRules(raw, true);
    }

    private List<WeaknessRule> parseResistances(JsonNode raw) {
        return parseRules(raw, false);
    }

    private List<WeaknessRule> parseRules(JsonNode raw, boolean multiplier) {
        if (raw == null || !raw.isArray()) {
            return List.of();
        }
        List<WeaknessRule> rules = new ArrayList<>();
        for (JsonNode node : raw) {
            String type = node.path("type").asText(null);
            String value = node.path("value").asText("");
            if (type != null) {
                rules.add(new WeaknessRule(type, multiplier ? parseMultiplier(value) : parseResistanceValue(value)));
            }
        }
        return rules;
    }

    private List<AbilityDef> parseAbilities(JsonNode raw) {
        if (raw == null || !raw.isArray()) {
            return List.of();
        }
        List<AbilityDef> result = new ArrayList<>();
        for (JsonNode node : raw) {
            String name = node.path("name").asText("");
            String text = node.path("text").asText("");
            boolean activated = text.contains("Once during your turn") || text.contains("you may");
            result.add(AbilityDef.builder()
                .name(name)
                .text(text)
                .activated(activated)
                .oncePerTurn(activated)
                .build());
        }
        return result;
    }

    private List<AttackDefinition> parseAttacks(JsonNode raw) {
        if (raw == null || !raw.isArray()) {
            return List.of();
        }
        List<AttackDefinition> attacks = new ArrayList<>();
        for (JsonNode node : raw) {
            DamageFormula formula = parseDamageFormula(node.path("damage").asText(""));
            attacks.add(AttackDefinition.builder()
                .name(node.path("name").asText(""))
                .cost(parseCost(node.path("cost")))
                .convertedEnergyCost(node.path("convertedEnergyCost").asInt(0))
                .damage(node.path("damage").asText(""))
                .baseDamage(formula.base())
                .damageType(formula.type())
                .text(node.path("text").asText(""))
                .build());
        }
        return attacks;
    }

    private List<String> parseCost(JsonNode raw) {
        if (raw == null || !raw.isArray()) {
            return List.of();
        }
        List<String> cost = new ArrayList<>();
        raw.forEach(node -> cost.add(node.asText()));
        return cost;
    }

    private DamageFormula parseDamageFormula(String damage) {
        if (damage == null || damage.isBlank()) {
            return new DamageFormula(0, DamageType.NONE);
        }
        String normalized = damage.trim().toLowerCase(Locale.ROOT).replace('×', 'x');
        int base = Integer.parseInt(normalized.replaceAll("[^0-9]", ""));
        if (normalized.endsWith("+")) {
            return new DamageFormula(base, DamageType.PLUS);
        }
        if (normalized.endsWith("x")) {
            return new DamageFormula(base, DamageType.TIMES);
        }
        return new DamageFormula(base, DamageType.FIXED);
    }

    private int parseMultiplier(String value) {
        return Integer.parseInt(value.replaceAll("[^0-9]", ""));
    }

    private int parseResistanceValue(String value) {
        return Integer.parseInt(value.replaceAll("[^\\-0-9]", ""));
    }

    private int orZero(Integer value) {
        return value == null ? 0 : value;
    }

    private List<String> orEmpty(List<String> value) {
        return value == null ? new ArrayList<>() : new ArrayList<>(value);
    }
}
