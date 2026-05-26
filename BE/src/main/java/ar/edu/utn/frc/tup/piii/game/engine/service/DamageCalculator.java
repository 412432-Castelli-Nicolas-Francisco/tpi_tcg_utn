package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.DamageCalculationContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.WeaknessRule;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class DamageCalculator {

    private static final int DEFAULT_WEAKNESS_MULTIPLIER = 2;
    private static final Pattern DAMAGE_COUNTERS_PATTERN = Pattern.compile(
        "put\\s+(\\d+)\\s+damage\\s+counters",
        Pattern.CASE_INSENSITIVE
    );

    private final CardHandlerRegistry registry;

    public DamageCalculator(CardHandlerRegistry registry) {
        this.registry = Objects.requireNonNull(registry, "registry is required");
    }

    public int calculate(AttackRequest request) {
        Objects.requireNonNull(request, "request is required");

        AttackDefinition attack = request.getAttack();
        int damage = parseDamage(attack);
        boolean direct = request.isDirect() || isDirectDamage(attack);

        if (direct) {
            damage = damage == 0 ? parseDirectDamageCounters(attack) : damage;
            return Math.max(0, damage);
        }

        damage += request.getBonusDamage();

        if (!request.isTargetBenched()) {
            damage = applyWeakness(damage, request.getAttacker(), request.getDefender());
            damage = applyResistance(damage, request.getAttacker(), request.getDefender());
        }

        damage = applyDefenderReduction(request, Math.max(0, damage));
        return Math.max(0, damage);
    }

    private int parseDamage(AttackDefinition attack) {
        if (attack == null) {
            return 0;
        }
        String damageText = attack.getDamage();
        if (damageText == null || damageText.isBlank()) {
            return Math.max(0, attack.getBaseDamage());
        }
        String numeric = damageText.replaceAll("[^0-9]", "");
        if (numeric.isBlank()) {
            return 0;
        }
        return Integer.parseInt(numeric);
    }

    private boolean isDirectDamage(AttackDefinition attack) {
        if (attack == null || attack.getText() == null) {
            return false;
        }
        return attack.getText().toLowerCase(Locale.ROOT).contains("put ")
            && attack.getText().toLowerCase(Locale.ROOT).contains("damage counters");
    }

    private int parseDirectDamageCounters(AttackDefinition attack) {
        if (attack == null || attack.getText() == null) {
            return 0;
        }
        Matcher matcher = DAMAGE_COUNTERS_PATTERN.matcher(attack.getText());
        if (!matcher.find()) {
            return 0;
        }
        return Integer.parseInt(matcher.group(1)) * 10;
    }

    private int applyWeakness(int damage, InPlayPokemon attacker, InPlayPokemon defender) {
        WeaknessRule weakness = matchingRule(attacker, defender == null ? List.of() : defender.getWeaknesses());
        if (weakness == null) {
            return damage;
        }
        int multiplier = weakness.value() <= 0 ? DEFAULT_WEAKNESS_MULTIPLIER : weakness.value();
        return damage * multiplier;
    }

    private int applyResistance(int damage, InPlayPokemon attacker, InPlayPokemon defender) {
        WeaknessRule resistance = matchingRule(attacker, defender == null ? List.of() : defender.getResistances());
        if (resistance == null) {
            return damage;
        }
        int value = resistance.value();
        if (value < 0) {
            return Math.max(0, damage + value);
        }
        return Math.max(0, damage - value);
    }

    private WeaknessRule matchingRule(InPlayPokemon attacker, List<WeaknessRule> rules) {
        if (attacker == null || attacker.getTypes() == null || rules == null) {
            return null;
        }
        return rules.stream()
            .filter(rule -> attacker.getTypes().stream().anyMatch(type -> type.equalsIgnoreCase(rule.type())))
            .findFirst()
            .orElse(null);
    }

    private int applyDefenderReduction(AttackRequest request, int damage) {
        GameContext context = request.getContext();
        if (context == null || context.getBoard() == null) {
            return damage;
        }

        DamageCalculationContext damageCtx = new DamageCalculationContext(
            request.getAttacker(),
            request.getDefender(),
            request.getAttack(),
            damage,
            false,
            request.isTargetBenched()
        );

        List<CardHandler> handlers = request.getAttackerPlayerId() == null
            ? registry.getActiveHandlers(context.getBoard())
            : registry.getActiveHandlersOrdered(context.getBoard(), request.getAttackerPlayerId());
        for (CardHandler handler : handlers) {
            handler.onBeforeDamageApplied(damageCtx, context);
        }
        return damageCtx.getDamage();
    }
}
