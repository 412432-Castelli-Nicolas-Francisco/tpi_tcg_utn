package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class ExecuteAttackEffectHandler extends AttackHandler {

    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";
    private static final String DIRECT_DAMAGE_COUNTERS = "DIRECT_DAMAGE_COUNTERS";
    private static final String DISCARD_ENERGY = "DISCARD_ENERGY";
    private static final String ENERGY_DISCARDED = "ENERGY_DISCARDED";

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
            case DISCARD_ENERGY -> discardAttackerEnergy(request, effect.getParams());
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

    /**
     * Discards energy from the attacker per the attack's text. params:
     *   - "amount": int — number of energy cards to discard (default 0)
     *   - "all": boolean — if true, discard all attached energy and ignore "amount"
     * Discards go to the attacker's owner discard pile. FIFO from attachedEnergies.
     */
    private void discardAttackerEnergy(AttackRequest request, JsonNode params) {
        InPlayPokemon attacker = request.getAttacker();
        GameContext ctx = request.getContext();
        if (attacker == null || ctx == null) {
            return;
        }
        List<String> attached = attacker.getAttachedEnergies();
        if (attached == null || attached.isEmpty()) {
            return;
        }
        boolean all = params != null && params.path("all").asBoolean(false);
        int amount = all ? attached.size() : (params == null ? 0 : params.path("amount").asInt(0));
        if (amount <= 0) {
            return;
        }
        int toDiscard = Math.min(amount, attached.size());
        PlayerBoard board = ctx.getPlayerBoard(request.getAttackerPlayerId());
        List<String> discarded = new ArrayList<>(toDiscard);
        for (int i = 0; i < toDiscard; i++) {
            String energyCardId = attached.remove(0);
            board.getDiscardPile().add(energyCardId);
            discarded.add(energyCardId);
        }
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ENERGY_DISCARDED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", request.getAttackerPlayerId(),
                "pokemonInstanceId", safeValue(attacker.getInstanceId()),
                "cardIds", discarded
            ))
            .build());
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
