package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.WeaknessRule;

import java.util.List;
import java.util.Objects;

public class DamageCalculator {

    private static final int DEFAULT_WEAKNESS_MULTIPLIER = 2;

    private final CardHandlerRegistry registry;

    public DamageCalculator(CardHandlerRegistry registry) {
        this.registry = Objects.requireNonNull(registry, "registry is required");
    }

    public int calculate(AttackRequest request) {
        Objects.requireNonNull(request, "request is required");

        int damage = request.isDirect()
            ? Math.max(request.getCurrentDamage(), request.getBaseDamage())
            : request.damageBeforeWeaknessAndResistance();

        if (!request.isDirect() && !request.isTargetBenched()) {
            if (!request.isIgnoreWeakness()) {
                int beforeWeakness = damage;
                damage = applyWeakness(damage, request.getAttacker(), request.getDefender());
                request.getResult().setWeaknessApplied(damage != beforeWeakness);
            }
            if (!request.isIgnoreResistance()) {
                int beforeResistance = damage;
                damage = applyResistance(damage, request.getAttacker(), request.getDefender());
                request.getResult().setResistanceApplied(damage != beforeResistance);
            }
        }

        request.setCurrentDamage(Math.max(0, damage));
        if (!request.isDirect() && !request.isIgnoreDefenderEffects()) {
            applyDefenderEffects(request);
        }

        return Math.max(0, request.getCurrentDamage());
    }

    public int applyWeakness(int damage, InPlayPokemon attacker, InPlayPokemon defender) {
        WeaknessRule weakness = matchingRule(attacker, defender == null ? List.of() : defender.getWeaknesses());
        if (weakness == null) {
            return damage;
        }
        int multiplier = weakness.value() <= 0 ? DEFAULT_WEAKNESS_MULTIPLIER : weakness.value();
        return damage * multiplier;
    }

    public int applyResistance(int damage, InPlayPokemon attacker, InPlayPokemon defender) {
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

    public int calculateDamageBeforeModifiers(AttackDefinition attack, int bonusDamage) {
        if (attack == null) {
            return 0;
        }
        DamageType damageType = attack.getDamageType() == null ? DamageType.NONE : attack.getDamageType();
        return switch (damageType) {
            case FIXED -> attack.getBaseDamage();
            case PLUS -> attack.getBaseDamage() + bonusDamage;
            case TIMES -> attack.getBaseDamage() * bonusDamage;
            case NONE -> 0;
        };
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

    public void applyDefenderEffects(AttackRequest request) {
        GameContext context = request.getContext();
        if (context == null || context.getBoard() == null) {
            return;
        }

        List<CardHandler> handlers = request.getAttackerPlayerId() == null
            ? registry.getActiveHandlers(context.getBoard())
            : registry.getActiveHandlersOrdered(context.getBoard(), request.getAttackerPlayerId());
        for (CardHandler handler : handlers) {
            handler.onBeforeDamageApplied(request, context);
        }
        request.setCurrentDamage(Math.max(0, request.getCurrentDamage()));
    }
}
