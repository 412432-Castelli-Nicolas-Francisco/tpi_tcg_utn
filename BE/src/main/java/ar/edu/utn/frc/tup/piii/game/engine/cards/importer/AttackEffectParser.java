package ar.edu.utn.frc.tup.piii.game.engine.cards.importer;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class AttackEffectParser {

    private static final Pattern DAMAGE_AMOUNT = Pattern.compile("(\\d+)\\s+damage");
    private static final Pattern DAMAGE_COUNTERS = Pattern.compile("(\\d+)\\s+damage counters?");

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

        if (normalized.contains("benched") && normalized.contains("damage")) {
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
