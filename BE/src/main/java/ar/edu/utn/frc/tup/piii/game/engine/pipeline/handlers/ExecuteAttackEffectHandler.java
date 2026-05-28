package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.Map;

public class ExecuteAttackEffectHandler extends AttackHandler {

    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";
    private static final String DIRECT_DAMAGE_COUNTERS = "DIRECT_DAMAGE_COUNTERS";

    private final AttackEffectRepositoryPort effectRepository;
    private final StatusEffectManager statusEffectManager;

    public ExecuteAttackEffectHandler(
        AttackEffectRepositoryPort effectRepository,
        StatusEffectManager statusEffectManager
    ) {
        this.effectRepository = effectRepository;
        this.statusEffectManager = statusEffectManager;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        for (AttackEffect effect : effectRepository.findByCardId(request.getAttackerCardId())) {
            if (!request.getAttack().getName().equals(effect.getAttackName())) {
                continue;
            }
            applyEffect(request, effect);
            if (request.getContext() != null && request.getContext().isFinished()) {
                return request.getResult();
            }
        }
        return proceed(request);
    }

    private void applyEffect(AttackRequest request, AttackEffect effect) {
        switch (effect.getEffectType()) {
            case "APPLY_POISONED" -> statusEffectManager.applyStatus(
                request.getDefender(), StatusCondition.POISONED, request.getContext());
            case "APPLY_BURNED" -> statusEffectManager.applyStatus(
                request.getDefender(), StatusCondition.BURNED, request.getContext());
            case "APPLY_ASLEEP" -> statusEffectManager.applyStatus(
                request.getDefender(), StatusCondition.ASLEEP, request.getContext());
            case "APPLY_PARALYZED" -> statusEffectManager.applyStatus(
                request.getDefender(), StatusCondition.PARALYZED, request.getContext());
            case "APPLY_CONFUSED" -> statusEffectManager.applyStatus(
                request.getDefender(), StatusCondition.CONFUSED, request.getContext());
            case DIRECT_DAMAGE_COUNTERS -> applyDirectDamageCounters(request, effect.getParams());
            default -> {
            }
        }
    }

    private void applyDirectDamageCounters(AttackRequest request, JsonNode params) {
        int amount = params == null ? 0 : params.path("amount").asInt(0);
        if (amount <= 0) {
            return;
        }

        request.getDefender().applyDamage(amount);
        request.markDamaged(request.getDefender());
        request.getResult().setDirect(true);
        publishDamageDealt(request, amount);
    }

    private void publishDamageDealt(AttackRequest request, int finalDamage) {
        GameContext context = request.getContext();
        if (context == null) {
            return;
        }
        context.enqueueEvent(GameEvent.builder()
            .eventType(DAMAGE_DEALT)
            .gameId(context.getGameId())
            .payload(Map.of(
                "attackerId", safeValue(request.getAttacker().getInstanceId()),
                "defenderId", safeValue(request.getDefender().getInstanceId()),
                "baseDamage", 0,
                "bonusDamage", 0,
                "weaknessApplied", false,
                "resistanceApplied", false,
                "finalDamage", finalDamage,
                "direct", true
            ))
            .build());
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
