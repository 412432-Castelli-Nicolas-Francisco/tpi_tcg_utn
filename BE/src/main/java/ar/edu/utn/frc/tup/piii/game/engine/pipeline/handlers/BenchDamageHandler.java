package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingBenchDamage;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageNarration;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class BenchDamageHandler extends AttackHandler {

    private static final String BENCH_DAMAGE = "BENCH_DAMAGE";
    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";
    private static final String BENCH_TARGETS_REQUESTED = "BENCH_TARGETS_REQUESTED";

    private final AttackEffectRepositoryPort effectRepository;
    private final DamageCalculator damageCalculator;

    public BenchDamageHandler(AttackEffectRepositoryPort effectRepository, DamageCalculator damageCalculator) {
        this.effectRepository = effectRepository;
        this.damageCalculator = damageCalculator;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        var maybeEffect = effectRepository.findByCardIdAndAttackNameAndEffectType(
            request.getAttackerCardId(),
            request.getAttack().getName(),
            BENCH_DAMAGE
        );
        if (maybeEffect.isPresent()) {
            boolean paused = applyBenchDamage(request, maybeEffect.get());
            if (paused) {
                // Halt the chain — SELECT_BENCH_TARGETS resumes from the post-damage handler.
                return request.getResult();
            }
        }
        return proceed(request);
    }

    /**
     * @return true if the pipeline must pause for the attacker to pick targets.
     */
    private boolean applyBenchDamage(AttackRequest request, AttackEffect effect) {
        GameContext ctx = request.getContext();
        if (ctx == null || request.getAttackerPlayerId() == null) {
            return false;
        }
        JsonNode params = effect.getParams();
        int amount = params == null ? 0 : params.path("amount").asInt(0);
        boolean applyWR = params != null
            && (params.path("applyWeaknessResistance").asBoolean(false) || params.path("applyWR").asBoolean(false));
        if (amount <= 0) {
            return false;
        }

        List<InPlayPokemon> bench = ctx.getOpponentBoard(request.getAttackerPlayerId()).getBench();
        if (bench.isEmpty()) {
            return false;
        }

        Integer count = (params != null && params.has("count") && !params.path("count").isNull())
            ? params.path("count").asInt() : null;
        boolean random = params != null && params.path("random").asBoolean(false);

        // No explicit count → "to each" semantics, hit them all.
        if (count == null) {
            for (InPlayPokemon b : bench) {
                hit(request, b, amount, applyWR);
            }
            return false;
        }

        // Bench has count or fewer → no decision possible, hit everything.
        if (bench.size() <= count) {
            for (InPlayPokemon b : bench) {
                hit(request, b, amount, applyWR);
            }
            return false;
        }

        if (random) {
            List<InPlayPokemon> picks = pickRandom(ctx.getRandomizer(), bench, count);
            for (InPlayPokemon b : picks) {
                hit(request, b, amount, applyWR);
            }
            return false;
        }

        pauseForSelection(ctx, request, amount, count, applyWR, bench);
        return true;
    }

    private List<InPlayPokemon> pickRandom(RandomizerPort randomizer, List<InPlayPokemon> bench, int count) {
        List<InPlayPokemon> copy = new ArrayList<>(bench);
        if (randomizer != null) {
            randomizer.shuffle(copy);
        }
        return copy.subList(0, Math.min(count, copy.size()));
    }

    private void pauseForSelection(
        GameContext ctx,
        AttackRequest request,
        int amount,
        int count,
        boolean applyWR,
        List<InPlayPokemon> bench
    ) {
        PendingBenchDamage pending = PendingBenchDamage.builder()
            .attackerInstanceId(safeValue(request.getAttacker().getInstanceId()))
            .attackerCardId(request.getAttackerCardId())
            .defenderInstanceId(request.getDefender() == null ? "" : safeValue(request.getDefender().getInstanceId()))
            .attackName(request.getAttack().getName())
            .amount(amount)
            .count(count)
            .applyWeaknessResistance(applyWR)
            .build();
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(request.getAttackerPlayerId());
        ctx.setPendingBenchDamage(pending);

        List<String> available = new ArrayList<>();
        for (InPlayPokemon b : bench) {
            available.add(safeValue(b.getInstanceId()));
        }

        ctx.enqueueEvent(GameEvent.builder()
            .eventType(BENCH_TARGETS_REQUESTED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", request.getAttackerPlayerId(),
                "attackerId", safeValue(request.getAttacker().getInstanceId()),
                "attackName", request.getAttack().getName(),
                "amount", amount,
                "count", count,
                "availableInstanceIds", available
            ))
            .build());
    }

    private void hit(AttackRequest request, InPlayPokemon target, int amount, boolean applyWR) {
        int damage = applyWR ? calculateModifiedBenchDamage(request, target, amount) : amount;
        target.applyDamage(damage);
        request.markDamaged(target);
        publishDamageDealt(request, target, damage);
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
                "damageSteps", DamageNarration.direct("BENCH_DAMAGE", finalDamage,
                    request.getAttackerCardId(), request.getAttack().getName()),
                "direct", !request.isTargetBenched()
            ))
            .build());
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
