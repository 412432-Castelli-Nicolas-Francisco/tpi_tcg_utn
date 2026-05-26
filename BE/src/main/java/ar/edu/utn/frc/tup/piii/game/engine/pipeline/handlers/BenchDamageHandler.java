package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.Map;

public class BenchDamageHandler extends AttackHandler {

    private static final String BENCH_DAMAGE = "BENCH_DAMAGE";
    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";

    private final AttackEffectRepositoryPort effectRepository;
    private final DamageCalculator damageCalculator;

    public BenchDamageHandler(AttackEffectRepositoryPort effectRepository, DamageCalculator damageCalculator) {
        this.effectRepository = effectRepository;
        this.damageCalculator = damageCalculator;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        effectRepository.findByCardIdAndAttackNameAndEffectType(
            request.getAttackerCardId(),
            request.getAttack().getName(),
            BENCH_DAMAGE
        ).ifPresent(effect -> applyBenchDamage(request, effect));
        return proceed(request);
    }

    private void applyBenchDamage(AttackRequest request, AttackEffect effect) {
        if (request.getContext() == null || request.getAttackerPlayerId() == null) {
            return;
        }
        JsonNode params = effect.getParams();
        int amount = params == null ? 0 : params.path("amount").asInt(0);
        boolean applyWeaknessResistance = params != null
            && (params.path("applyWeaknessResistance").asBoolean(false) || params.path("applyWR").asBoolean(false));
        if (amount <= 0) {
            return;
        }

        for (InPlayPokemon benched : request.getContext().getOpponentBoard(request.getAttackerPlayerId()).getBench()) {
            int damage = applyWeaknessResistance ? calculateModifiedBenchDamage(request, benched, amount) : amount;
            benched.applyDamage(damage);
            request.markDamaged(benched);
            publishDamageDealt(request, benched, damage);
        }
    }

    private int calculateModifiedBenchDamage(AttackRequest request, InPlayPokemon target, int amount) {
        AttackDefinition attack = AttackDefinition.builder()
            .name(request.getAttack().getName())
            .baseDamage(amount)
            .damageType(DamageType.FIXED)
            .build();
        return damageCalculator.calculate(AttackRequest.builder()
            .context(request.getContext())
            .attackerPlayerId(request.getAttackerPlayerId())
            .attacker(request.getAttacker())
            .defender(target)
            .attack(attack)
            .baseDamage(amount)
            .currentDamage(amount)
            .build());
    }

    private void publishDamageDealt(AttackRequest request, InPlayPokemon target, int finalDamage) {
        GameContext context = request.getContext();
        context.enqueueEvent(GameEvent.builder()
            .eventType(DAMAGE_DEALT)
            .gameId(context.getGameId())
            .payload(Map.of(
                "attackerId", safeValue(request.getAttacker().getInstanceId()),
                "defenderId", safeValue(target.getInstanceId()),
                "baseDamage", finalDamage,
                "bonusDamage", 0,
                "weaknessApplied", false,
                "resistanceApplied", false,
                "finalDamage", finalDamage,
                "direct", !request.isTargetBenched()
            ))
            .build());
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
