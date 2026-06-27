package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageStep;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class DamageNarration {
    public static final String DEFENDER_STEPS = "damageDefenderSteps";

    private DamageNarration() { }

    public static List<DamageStep> forAttack(AttackRequest request, int finalDamage) {
        List<DamageStep> steps = new ArrayList<>();
        String attackName = request.getAttack() == null ? "" : request.getAttack().getName();
        int base = Math.max(0, intExtra(request, "narrationBaseDamage", request.getBaseDamage()));
        steps.add(step("BASE", "DAMAGE_BASE", base, 0, base, request.getAttackerCardId(), attackName));
        int value = base;

        int bonus = request.getBonusDamage();
        DamageType type = request.getAttack() == null ? null : request.getAttack().getDamageType();
        if (type == DamageType.TIMES && bonus > 0) {
            int after = base * bonus;
            DamageStep multiply = step("MULTIPLY", source(request, "ATTACK_MULTIPLIER"), after - value,
                value, after, request.getAttackerCardId(), attackName);
            multiply.setFactor(bonus);
            multiply.setCount(intExtra(request, "narrationCount", bonus));
            multiply.setUnitAmount(intExtra(request, "narrationUnitAmount", base));
            steps.add(multiply);
            value = after;
        } else if (type == DamageType.PLUS && bonus != 0) {
            int after = Math.max(0, value + bonus);
            DamageStep add = step("ADD", source(request, "ATTACK_BONUS"), after - value,
                value, after, request.getAttackerCardId(), attackName);
            applyFormulaMetadata(add, request);
            steps.add(add);
            value = after;
        }

        if (request.getFlatDamageModifier() != 0) {
            int after = Math.max(0, value + request.getFlatDamageModifier());
            steps.add(step(request.getFlatDamageModifier() > 0 ? "ADD" : "REDUCE", "TOOL_MODIFIER",
                after - value, value, after, request.getAttacker().getAttachedTool(), attackName));
            value = after;
        }
        int weakness = intExtra(request, "weaknessDamageAdded", 0);
        if (weakness > 0) {
            steps.add(step("MULTIPLY", "WEAKNESS", weakness, value, value + weakness, null, attackName));
            value += weakness;
        }
        int resistance = intExtra(request, "resistanceDamageReduced", 0);
        if (resistance > 0) {
            int after = Math.max(0, value - resistance);
            steps.add(step("REDUCE", "RESISTANCE", after - value, value, after, null, attackName));
            value = after;
        }
        appendDefenderSteps(request, steps);
        value = steps.get(steps.size() - 1).getValueAfter();
        if (Boolean.TRUE.equals(request.getExtra().get("narrationPrevented")) && value != finalDamage) {
            steps.add(step("PREVENT", source(request, "COIN_TAILS_FAIL"), finalDamage - value,
                value, finalDamage, request.getAttackerCardId(), attackName));
        } else if (value != finalDamage) {
            String kind = finalDamage == 0 ? "PREVENT" : (finalDamage < value ? "REDUCE" : "ADD");
            steps.add(step(kind, "OTHER_EFFECT", finalDamage - value, value, finalDamage, null, attackName));
        }
        return steps;
    }

    public static List<DamageStep> direct(String sourceKey, int amount, String cardId, String attackName) {
        return List.of(step("DIRECT", sourceKey, amount, 0, Math.max(0, amount), cardId, attackName));
    }

    @SuppressWarnings("unchecked")
    private static void appendDefenderSteps(AttackRequest request, List<DamageStep> target) {
        Object raw = request.getExtra() == null ? null : request.getExtra().get(DEFENDER_STEPS);
        if (!(raw instanceof List<?> list)) return;
        for (Object item : list) {
            if (item instanceof DamageStep step && step.getValueBefore() != step.getValueAfter()) target.add(step);
        }
    }

    private static void applyFormulaMetadata(DamageStep step, AttackRequest request) {
        int count = intExtra(request, "narrationCount", 0);
        int unit = intExtra(request, "narrationUnitAmount", 0);
        if (count > 0) step.setCount(count);
        if (unit > 0) step.setUnitAmount(unit);
    }

    private static String source(AttackRequest request, String fallback) {
        Object source = request.getExtra() == null ? null : request.getExtra().get("narrationSourceKey");
        return source == null || source.toString().isBlank() ? fallback : source.toString();
    }

    private static int intExtra(AttackRequest request, String key, int fallback) {
        Object value = request.getExtra() == null ? null : request.getExtra().get(key);
        return value instanceof Number number ? number.intValue() : fallback;
    }

    private static DamageStep step(String kind, String source, int amount, int before, int after,
                                   String cardId, String attackName) {
        return DamageStep.builder().kind(kind).sourceKey(source).amount(amount).valueBefore(before)
            .valueAfter(after).cardId(cardId).attackName(attackName).build();
    }
}
