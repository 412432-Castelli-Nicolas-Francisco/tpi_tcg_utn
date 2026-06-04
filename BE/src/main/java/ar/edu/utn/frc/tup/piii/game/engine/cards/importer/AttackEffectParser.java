package ar.edu.utn.frc.tup.piii.game.engine.cards.importer;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class AttackEffectParser {

    private static final Pattern DAMAGE_AMOUNT = Pattern.compile("(\\d+)\\s+damage");
    private static final Pattern DAMAGE_COUNTERS = Pattern.compile("(\\d+)\\s+damage counters?");
    /**
     * Matches ONLY genuine "damage to ... benched" attacks (e.g. "Does 20 damage to 1
     * of your opponent's Benched Pokémon"). Filters out multiplier attacks such as
     * Circle Circuit's "20 damage times the number of your Benched Pokémon" — that
     * text contains "benched" + "damage" but is a TIMES attack against the active,
     * not a flat bench attack. See plan-latencia/06-bug-circle-circuit-bench-damage.md
     */
    private static final Pattern DAMAGE_TO_BENCHED = Pattern.compile(
        "\\d+\\s+damage\\s+to\\s+(?:1|2|3|each)\\s+of\\s+(?:your\\s+opponent'?s?\\s+|your\\s+)?benched",
        Pattern.CASE_INSENSITIVE);

    private final ObjectMapper objectMapper;

    public AttackEffectParser(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public List<ParsedAttackEffect> parse(String cardId, JsonNode attacks) {
        if (attacks == null || !attacks.isArray()) {
            return List.of();
        }
        List<ParsedAttackEffect> effects = new ArrayList<>();
        for (JsonNode attack : attacks) {
            String attackName = attack.path("name").asText("");
            String text = attack.path("text").asText("");
            if (attackName.isBlank() || text.isBlank()) {
                continue;
            }
            effects.addAll(parseAttack(cardId, attackName, text));
        }
        return effects;
    }

    private List<ParsedAttackEffect> parseAttack(String cardId, String attackName, String text) {
        String normalized = normalize(text);
        List<ParsedAttackEffect> effects = new ArrayList<>();

        // Strict bench-damage detection: only when the text says "damage to ... benched".
        // Avoids false positives for multiplier attacks like Circle Circuit
        // ("20 damage times the number of your Benched Pokémon"), which mention
        // "benched" + "damage" but target the active.
        if (DAMAGE_TO_BENCHED.matcher(normalized).find()) {
            int amount = firstNumber(DAMAGE_AMOUNT, normalized, 0);
            ObjectNode params = objectMapper.createObjectNode()
                .put("amount", amount)
                .put("target", "OPPONENT_BENCH")
                .put("applyWeaknessResistance", false);
            effects.add(new ParsedAttackEffect(cardId, attackName, "BENCH_DAMAGE", params));
        }

        if (normalized.contains("damage counter")) {
            int counters = firstNumber(DAMAGE_COUNTERS, normalized, 0);
            ObjectNode params = objectMapper.createObjectNode()
                .put("counters", counters)
                .put("amount", counters * 10)
                .put("direct", true);
            effects.add(new ParsedAttackEffect(cardId, attackName, "DIRECT_DAMAGE_COUNTERS", params));
        }

        addStatusEffect(effects, cardId, attackName, normalized, "poisoned", "APPLY_POISONED");
        addStatusEffect(effects, cardId, attackName, normalized, "burned", "APPLY_BURNED");
        addStatusEffect(effects, cardId, attackName, normalized, "asleep", "APPLY_ASLEEP");
        addStatusEffect(effects, cardId, attackName, normalized, "paralyzed", "APPLY_PARALYZED");
        addStatusEffect(effects, cardId, attackName, normalized, "confused", "APPLY_CONFUSED");

        if (normalized.contains("isn't affected by weakness")) {
            effects.add(flagEffect(cardId, attackName, "IGNORE_WEAKNESS"));
        }
        if (normalized.contains("isn't affected by resistance")
            || normalized.contains("weakness or resistance")
            || normalized.contains("weakness, resistance")) {
            effects.add(flagEffect(cardId, attackName, "IGNORE_RESISTANCE"));
        }
        if (normalized.contains("any other effects on your opponent's active pokemon")) {
            effects.add(flagEffect(cardId, attackName, "IGNORE_DEFENDER_EFFECTS"));
        }

        return effects;
    }

    private void addStatusEffect(List<ParsedAttackEffect> effects, String cardId, String attackName,
                                 String normalized, String statusText, String effectType) {
        if (normalized.contains(statusText)) {
            ObjectNode params = objectMapper.createObjectNode()
                .put("status", effectType.replace("APPLY_", ""));
            effects.add(new ParsedAttackEffect(cardId, attackName, effectType, params));
        }
    }

    private ParsedAttackEffect flagEffect(String cardId, String attackName, String effectType) {
        return new ParsedAttackEffect(cardId, attackName, effectType, objectMapper.createObjectNode());
    }

    private int firstNumber(Pattern pattern, String text, int defaultValue) {
        Matcher matcher = pattern.matcher(text);
        if (!matcher.find()) {
            return defaultValue;
        }
        return Integer.parseInt(matcher.group(1));
    }

    private String normalize(String value) {
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFKC)
            .replace('’', '\'')
            .replace('×', 'x');
        return normalized.toLowerCase(Locale.ROOT);
    }
}
