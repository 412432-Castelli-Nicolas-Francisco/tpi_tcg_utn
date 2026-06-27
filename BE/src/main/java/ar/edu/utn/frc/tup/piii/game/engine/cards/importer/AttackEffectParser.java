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

/**
 * Effect-type catalog produced by this parser (read by the engine via attack_effects table):
 *
 *   Existing (v1):
 *     BENCH_DAMAGE                  { amount, target, applyWeaknessResistance }
 *     DIRECT_DAMAGE_COUNTERS        { counters, amount, direct }
 *     APPLY_POISONED/BURNED/...     { status }
 *     IGNORE_WEAKNESS/RESISTANCE    {}
 *     IGNORE_DEFENDER_EFFECTS       {}
 *
 *   Added (v2) — engine-rebuild Phase A:
 *     FLIP_HEADS_BONUS_DAMAGE       { bonus }
 *     FLIP_TAILS_FAIL               {}
 *     FLIP_COINS_TIMES_DAMAGE       { coins, perHeads, untilTails }
 *     RECOIL_DAMAGE                 { amount }
 *     FLIP_TAILS_SELF_DAMAGE        { amount }
 *     HEAL_SELF                     { amount, removeStatus }
 *     HEAL_OWN_POKEMON              { amount, scope }    scope: ANY | BENCH | ALL
 *     DISCARD_ENERGY_SELF           { count, energyType } count: int | "all"
 *     DISCARD_ENERGY_DEFENDER       { count, requireFlip }
 *     DAMAGE_PER_OWN_ENERGY         { perEnergy, energyType }
 *     DAMAGE_PER_OWN_BENCH          { perBenched }
 *     BONUS_IF_DEFENDER_IS_EX       { bonus }
 *     DRAW_CARDS                    { count }
 *     SWITCH_SELF_WITH_BENCH        { forceOpponentSwitch }
 *
 * Single attack may emit multiple rows (e.g. "Discard an Energy and heal all damage"
 * yields DISCARD_ENERGY_SELF + HEAL_SELF). Detection order matters when patterns
 * overlap — see inline comments at each block.
 */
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
    /**
     * Captures the numeric count in "to N of (your |opponent's )benched" attacks
     * so the BenchDamageHandler can prompt the attacker to pick which benched
     * Pokémon take the spread. Group(1) is the digit, may be null when the text
     * uses "each".
     */
    private static final Pattern BENCH_DAMAGE_COUNT = Pattern.compile(
        "\\d+\\s+damage\\s+to\\s+(\\d+)\\s+of\\s+(?:your\\s+opponent'?s?\\s+|your\\s+)?benched",
        Pattern.CASE_INSENSITIVE);
    private static final Pattern BENCH_DAMAGE_RANDOM = Pattern.compile(
        "damage\\s+to\\s+\\d+\\s+of\\s+(?:your\\s+opponent'?s?\\s+|your\\s+)?benched\\s+pokemon[^.]*\\bat\\s+random\\b",
        Pattern.CASE_INSENSITIVE);

    // --- v2 patterns ---

    private static final Pattern FLIP_HEADS_BONUS =
        Pattern.compile("flip a coin\\. if heads, this attack does (\\d+) more damage");
    private static final Pattern FLIP_TAILS_FAIL =
        Pattern.compile("flip a coin\\. if tails, this attack does nothing");
    // "Flip N coins. This attack does X damage for each heads" / "X damage times the number of heads"
    private static final Pattern FLIP_N_COINS_FOR_EACH =
        Pattern.compile("flip (\\d+) coins\\.[^.]*?(\\d+) (?:more )?damage (?:for each heads|times the number of heads)");
    private static final Pattern FLIP_UNTIL_TAILS =
        Pattern.compile("flip a coin until you get tails\\.[^.]*?(\\d+) (?:more )?damage (?:for each heads|times the number of heads)");
    private static final Pattern FLIP_TAILS_SELF_DMG =
        Pattern.compile("flip a coin\\. if tails, this pokemon does (\\d+) damage to itself");

    private static final Pattern RECOIL_SELF =
        Pattern.compile("this pokemon does (\\d+) damage to itself");

    // "Heal 30 damage from this Pokémon" — must NOT match "from 1 of your Benched/Pokémon"
    private static final Pattern HEAL_SELF_PAT =
        Pattern.compile("heal (\\d+) damage(?: and remove all special conditions)? from this pokemon");
    // "Heal all damage from this Pokémon" / "...heal all damage from it" (e.g. Starmie's Recover)
    private static final Pattern HEAL_ALL_SELF_PAT =
        Pattern.compile("heal all damage(?: and remove all special conditions)? from (?:this pokemon|it)");
    private static final Pattern HEAL_OWN_ANY =
        Pattern.compile("heal (\\d+) damage from 1 of your(?: benched)? pokemon");
    private static final Pattern HEAL_OWN_ALL =
        Pattern.compile("heal (\\d+) damage from each of your pokemon");

    // "Discard an Energy attached to this Pokémon" / "Discard all Fire Energy..." / "Discard a Fire Energy..."
    private static final Pattern DISCARD_SELF_ENERGY =
        Pattern.compile("discard (an?|all|the top|\\d+) (?:([a-z]+) )?energy(?: card)?(?: attached)? (?:attached )?to this pokemon");
    // "Discard an Energy attached to your opponent's Active Pokémon" — optionally preceded by "Flip... if heads,"
    private static final Pattern DISCARD_DEFENDER_ENERGY =
        Pattern.compile("(flip a coin\\. if heads, )?discard (an?|\\d+) (?:([a-z]+) )?energy(?: card)? attached to your opponent'?s? active pokemon");

    // "This attack does X more damage for each Fire Energy attached to this Pokémon"
    private static final Pattern DAMAGE_PER_ENERGY =
        Pattern.compile("(\\d+) more damage for each ([a-z]+) energy attached to this pokemon");
    // "This attack does X damage times the amount of Energy attached to this Pokémon"
    private static final Pattern DAMAGE_TIMES_OWN_ENERGY =
        Pattern.compile("(\\d+) (?:more )?damage times the amount of energy attached to this pokemon");
    // "This attack does X damage times the number of your Benched Pokémon"
    private static final Pattern DAMAGE_PER_OWN_BENCH_PAT =
        Pattern.compile("(\\d+) damage times the number of your benched pokemon");

    // "If your opponent's Active Pokémon is a Pokémon-EX, this attack does X more damage"
    private static final Pattern BONUS_VS_EX =
        Pattern.compile("if your opponent'?s? active pokemon is a pokemon-?ex, this attack does (\\d+) more damage");

    private static final Pattern DRAW_N_CARDS =
        Pattern.compile("\\bdraw (\\d+|a) cards?\\b");

    private static final Pattern SWITCH_SELF_BENCH =
        Pattern.compile("switch this pokemon with 1 of your benched pokemon");
    private static final Pattern OPPONENT_FORCED_SWITCH_FOLLOWUP =
        Pattern.compile("your opponent switches his or her active pokemon");

    // "Flip 3 coins. For each heads, attach a Water Energy card from your
    // discard pile to your Benched Pokémon in any way you like." (Lapras XY1)
    private static final Pattern ATTACH_DISCARD_ENERGY_ON_FLIP_PAT =
        Pattern.compile(
            "flip (\\d+) coins?\\.\\s*for each heads,? attach (?:a|an|\\d+) ([a-z]+) energy(?: card)?\\s+from your discard pile to your benched pokemon"
        );
    // "Attach a Darkness Energy card from your discard pile to 1 of your
    // Benched Pokémon." (Yveltal XY1 78 / Oblivion Wing). Requiring the attach
    // clause to start the text or a sentence avoids also matching Seafaring.
    private static final Pattern ATTACH_DISCARD_ENERGY_PAT =
        Pattern.compile(
            "(?:^|\\.\\s*)attach (a|an|\\d+) ([a-z]+) energy(?: card)?\\s+from your discard pile to (?:1 of )?your benched pokemon"
        );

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

        // --- v1 patterns (unchanged) ---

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
            Matcher countMatcher = BENCH_DAMAGE_COUNT.matcher(normalized);
            if (countMatcher.find()) {
                params.put("count", Integer.parseInt(countMatcher.group(1)));
            }
            if (BENCH_DAMAGE_RANDOM.matcher(normalized).find()) {
                params.put("random", true);
            }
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

        // --- v2 patterns ---

        // Order matters: detect specific FLIP_TAILS_SELF_DAMAGE before generic RECOIL_SELF
        // (both contain "X damage to itself"). Same for DAMAGE_PER_OWN_BENCH before
        // DAMAGE_TIMES_OWN_ENERGY (both contain "X damage times").
        Matcher m;

        m = FLIP_HEADS_BONUS.matcher(normalized);
        if (m.find()) {
            ObjectNode p = objectMapper.createObjectNode().put("bonus", Integer.parseInt(m.group(1)));
            effects.add(new ParsedAttackEffect(cardId, attackName, "FLIP_HEADS_BONUS_DAMAGE", p));
        }

        if (FLIP_TAILS_FAIL.matcher(normalized).find()) {
            effects.add(flagEffect(cardId, attackName, "FLIP_TAILS_FAIL"));
        }

        m = FLIP_N_COINS_FOR_EACH.matcher(normalized);
        if (m.find()) {
            ObjectNode p = objectMapper.createObjectNode()
                .put("coins", Integer.parseInt(m.group(1)))
                .put("perHeads", Integer.parseInt(m.group(2)))
                .put("untilTails", false);
            effects.add(new ParsedAttackEffect(cardId, attackName, "FLIP_COINS_TIMES_DAMAGE", p));
        } else {
            m = FLIP_UNTIL_TAILS.matcher(normalized);
            if (m.find()) {
                ObjectNode p = objectMapper.createObjectNode()
                    .put("coins", 0)
                    .put("perHeads", Integer.parseInt(m.group(1)))
                    .put("untilTails", true);
                effects.add(new ParsedAttackEffect(cardId, attackName, "FLIP_COINS_TIMES_DAMAGE", p));
            }
        }

        m = FLIP_TAILS_SELF_DMG.matcher(normalized);
        if (m.find()) {
            ObjectNode p = objectMapper.createObjectNode().put("amount", Integer.parseInt(m.group(1)));
            effects.add(new ParsedAttackEffect(cardId, attackName, "FLIP_TAILS_SELF_DAMAGE", p));
        } else {
            // Plain recoil (not behind a flip)
            m = RECOIL_SELF.matcher(normalized);
            if (m.find()) {
                ObjectNode p = objectMapper.createObjectNode().put("amount", Integer.parseInt(m.group(1)));
                effects.add(new ParsedAttackEffect(cardId, attackName, "RECOIL_DAMAGE", p));
            }
        }

        m = HEAL_ALL_SELF_PAT.matcher(normalized);
        if (m.find()) {
            boolean removeStatus = normalized.contains("remove all special conditions");
            ObjectNode p = objectMapper.createObjectNode()
                .put("all", true)
                .put("removeStatus", removeStatus);
            effects.add(new ParsedAttackEffect(cardId, attackName, "HEAL_SELF", p));
        } else {
            m = HEAL_SELF_PAT.matcher(normalized);
            if (m.find()) {
                boolean removeStatus = normalized.contains("remove all special conditions");
                ObjectNode p = objectMapper.createObjectNode()
                    .put("amount", Integer.parseInt(m.group(1)))
                    .put("removeStatus", removeStatus);
                effects.add(new ParsedAttackEffect(cardId, attackName, "HEAL_SELF", p));
            }
        }
        m = HEAL_OWN_ANY.matcher(normalized);
        if (m.find()) {
            String scope = normalized.contains("benched pokemon") ? "BENCH" : "ANY";
            ObjectNode p = objectMapper.createObjectNode()
                .put("amount", Integer.parseInt(m.group(1)))
                .put("scope", scope);
            effects.add(new ParsedAttackEffect(cardId, attackName, "HEAL_OWN_POKEMON", p));
        }
        m = HEAL_OWN_ALL.matcher(normalized);
        if (m.find()) {
            ObjectNode p = objectMapper.createObjectNode()
                .put("amount", Integer.parseInt(m.group(1)))
                .put("scope", "ALL");
            effects.add(new ParsedAttackEffect(cardId, attackName, "HEAL_OWN_POKEMON", p));
        }

        m = DISCARD_SELF_ENERGY.matcher(normalized);
        if (m.find()) {
            String qty = m.group(1);
            String energyType = m.group(2) == null ? "ANY" : capitalize(m.group(2));
            ObjectNode p = objectMapper.createObjectNode().put("energyType", energyType);
            if ("all".equals(qty)) {
                p.put("count", "all");
            } else {
                p.put("count", parseCount(qty));
            }
            effects.add(new ParsedAttackEffect(cardId, attackName, "DISCARD_ENERGY_SELF", p));
        }

        m = DISCARD_DEFENDER_ENERGY.matcher(normalized);
        if (m.find()) {
            boolean requireFlip = m.group(1) != null;
            String qty = m.group(2);
            ObjectNode p = objectMapper.createObjectNode()
                .put("count", parseCount(qty))
                .put("requireFlip", requireFlip);
            effects.add(new ParsedAttackEffect(cardId, attackName, "DISCARD_ENERGY_DEFENDER", p));
        }

        // DAMAGE_PER_OWN_BENCH must run BEFORE DAMAGE_TIMES_OWN_ENERGY because both match
        // "X damage times the ...". The bench pattern is more specific.
        m = DAMAGE_PER_OWN_BENCH_PAT.matcher(normalized);
        boolean matchedBenchScale = m.find();
        if (matchedBenchScale) {
            ObjectNode p = objectMapper.createObjectNode().put("perBenched", Integer.parseInt(m.group(1)));
            effects.add(new ParsedAttackEffect(cardId, attackName, "DAMAGE_PER_OWN_BENCH", p));
        }
        if (!matchedBenchScale) {
            m = DAMAGE_PER_ENERGY.matcher(normalized);
            if (m.find()) {
                ObjectNode p = objectMapper.createObjectNode()
                    .put("perEnergy", Integer.parseInt(m.group(1)))
                    .put("energyType", capitalize(m.group(2)));
                effects.add(new ParsedAttackEffect(cardId, attackName, "DAMAGE_PER_OWN_ENERGY", p));
            }
            m = DAMAGE_TIMES_OWN_ENERGY.matcher(normalized);
            if (m.find()) {
                ObjectNode p = objectMapper.createObjectNode()
                    .put("perEnergy", Integer.parseInt(m.group(1)))
                    .put("energyType", "ANY");
                effects.add(new ParsedAttackEffect(cardId, attackName, "DAMAGE_PER_OWN_ENERGY", p));
            }
        }

        m = BONUS_VS_EX.matcher(normalized);
        if (m.find()) {
            ObjectNode p = objectMapper.createObjectNode().put("bonus", Integer.parseInt(m.group(1)));
            effects.add(new ParsedAttackEffect(cardId, attackName, "BONUS_IF_DEFENDER_IS_EX", p));
        }

        m = DRAW_N_CARDS.matcher(normalized);
        if (m.find()) {
            String qty = m.group(1);
            int count = qty.equals("a") ? 1 : Integer.parseInt(qty);
            ObjectNode p = objectMapper.createObjectNode().put("count", count);
            effects.add(new ParsedAttackEffect(cardId, attackName, "DRAW_CARDS", p));
        }

        if (SWITCH_SELF_BENCH.matcher(normalized).find()) {
            boolean forceOpponent = OPPONENT_FORCED_SWITCH_FOLLOWUP.matcher(normalized).find();
            ObjectNode p = objectMapper.createObjectNode().put("forceOpponentSwitch", forceOpponent);
            effects.add(new ParsedAttackEffect(cardId, attackName, "SWITCH_SELF_WITH_BENCH", p));
        }

        // Seafaring-style: "Flip N coins. For each heads, attach a Water Energy
        // card from your discard pile to your Benched Pokémon ...". The earlier
        // FLIP_N_COINS_FOR_EACH pattern requires the text to mention "damage"
        // for each heads, so this rule never collides with it.
        m = ATTACH_DISCARD_ENERGY_ON_FLIP_PAT.matcher(normalized);
        if (m.find()) {
            ObjectNode p = objectMapper.createObjectNode()
                .put("coins", Integer.parseInt(m.group(1)))
                .put("energyType", capitalize(m.group(2)));
            effects.add(new ParsedAttackEffect(cardId, attackName, "ATTACH_DISCARD_ENERGY_ON_FLIP", p));
        }

        m = ATTACH_DISCARD_ENERGY_PAT.matcher(normalized);
        if (m.find()) {
            int count = "a".equals(m.group(1)) || "an".equals(m.group(1))
                ? 1 : Integer.parseInt(m.group(1));
            ObjectNode p = objectMapper.createObjectNode()
                .put("count", count)
                .put("energyType", capitalize(m.group(2)));
            effects.add(new ParsedAttackEffect(cardId, attackName, "ATTACH_DISCARD_ENERGY", p));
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

    private int parseCount(String token) {
        if (token == null) return 1;
        return switch (token) {
            case "a", "an", "the top" -> 1;
            default -> {
                try { yield Integer.parseInt(token); }
                catch (NumberFormatException e) { yield 1; }
            }
        };
    }

    private String capitalize(String s) {
        if (s == null || s.isEmpty()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private String normalize(String value) {
        // NFD decomposes accented characters (é -> e + combining-acute); the regex
        // strips the combining marks, leaving plain ASCII. This lets patterns use
        // "pokemon" (no accent) and still match real card text containing "Pokémon".
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFD)
            .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
            .replace('’', '\'')
            .replace('×', 'x');
        return normalized.toLowerCase(Locale.ROOT);
    }
}
