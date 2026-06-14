package ar.edu.utn.frc.tup.piii.game.engine.pipeline;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.ApplyAttackerEffectsHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.ApplyDefenderEffectsHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.ApplyResistanceHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.ApplyWeaknessHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.BenchDamageHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.CalculateBaseDamageHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.CardEffectsPostDamageHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.CheckKnockoutHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.DealDamageHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.ExecuteAttackEffectHandler;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers.ValidateAttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.service.KnockOutResolver;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.EffectStrategyRegistry;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;

import java.util.List;
import java.util.Optional;

public class AttackPipeline {

    private final AttackHandler head;
    /**
     * First handler of the post-bench-damage sub-segment (postDamage → checkKnockout).
     * Used to resume the pipeline after the attacker picks bench targets via
     * SELECT_BENCH_TARGETS. The main {@link #process(AttackRequest)} entry point
     * still runs the full chain.
     */
    private final AttackHandler postBenchHead;
    private final AttackHandler knockoutHead;

    public AttackPipeline() {
        this(new CardHandlerRegistry(List.of()), null, new ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer());
    }

    public AttackPipeline(
        CardHandlerRegistry registry,
        AttackEffectRepositoryPort effectRepository,
        RandomizerPort randomizer
    ) {
        this(
            new DamageCalculator(registry),
            registry,
            new VictoryConditionChecker(),
            effectRepository == null ? new NoOpAttackEffectRepository() : effectRepository,
            randomizer == null ? new ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer() : randomizer,
            new EnergyRequirementValidator()
        );
    }

    public AttackPipeline(
        DamageCalculator damageCalculator,
        CardHandlerRegistry registry,
        VictoryConditionChecker victoryConditionChecker,
        AttackEffectRepositoryPort effectRepository,
        RandomizerPort randomizer,
        EnergyRequirementValidator energyRequirementValidator
    ) {
        StatusEffectManager statusEffectManager = new StatusEffectManager(randomizer, registry, victoryConditionChecker);
        KnockOutResolver knockOutResolver = new KnockOutResolver(victoryConditionChecker, registry);
        EffectStrategyRegistry strategyRegistry = EffectStrategyRegistry.defaultRegistry(statusEffectManager, randomizer);

        var validate = new ValidateAttackHandler(energyRequirementValidator);
        var calculateBase = new CalculateBaseDamageHandler();
        var attackerEffects = new ApplyAttackerEffectsHandler(registry, effectRepository, strategyRegistry);
        var weakness = new ApplyWeaknessHandler(damageCalculator);
        var resistance = new ApplyResistanceHandler(damageCalculator);
        var defenderEffects = new ApplyDefenderEffectsHandler(registry);
        var dealDamage = new DealDamageHandler();
        var executeEffect = new ExecuteAttackEffectHandler(effectRepository, strategyRegistry);
        var benchDamage = new BenchDamageHandler(effectRepository, damageCalculator);
        var postDamage = new CardEffectsPostDamageHandler(registry);
        var checkKnockout = new CheckKnockoutHandler(knockOutResolver);

        validate.setNext(calculateBase)
            .setNext(attackerEffects)
            .setNext(weakness)
            .setNext(resistance)
            .setNext(defenderEffects)
            .setNext(dealDamage)
            .setNext(executeEffect)
            .setNext(benchDamage)
            .setNext(postDamage)
            .setNext(checkKnockout);

        this.head = validate;
        this.postBenchHead = postDamage;
        this.knockoutHead = checkKnockout;
    }

    public AttackResult process(AttackRequest request) {
        return head.handle(request);
    }

    /**
     * Resumes the pipeline after a bench-target selection. Runs only
     * post-damage card effects + KO check; the upstream segment already
     * executed before the pause.
     */
    public AttackResult processPostBenchDamage(AttackRequest request) {
        return postBenchHead.handle(request);
    }

    public AttackResult processKnockout(AttackRequest request) {
        return knockoutHead.handle(request);
    }

    private static final class NoOpAttackEffectRepository implements AttackEffectRepositoryPort {

        @Override
        public Optional<AttackEffect> findByCardIdAndAttackNameAndEffectType(
            String cardId,
            String attackName,
            String effectType
        ) {
            return Optional.empty();
        }

        @Override
        public List<AttackEffect> findByCardId(String cardId) {
            return List.of();
        }
    }

}
