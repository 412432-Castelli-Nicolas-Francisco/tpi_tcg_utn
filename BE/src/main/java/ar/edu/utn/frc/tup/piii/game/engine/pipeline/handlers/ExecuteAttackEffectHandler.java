package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.EffectStrategyRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.EffectType;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;

/**
 * Step 8 in AttackPipeline — dispatches POST_DAMAGE strategies for every
 * attack_effects row matching the current attack. Unknown effect_type strings
 * are skipped silently (logged via parser drift); registered POST_DAMAGE types
 * always resolve to a strategy because the registry asserts exhaustiveness at
 * construction.
 *
 * BENCH_DAMAGE is registered as a no-op strategy because BenchDamageHandler
 * (step 9) handles bench-damage rows independently.
 */
public class ExecuteAttackEffectHandler extends AttackHandler {

    private final AttackEffectRepositoryPort effectRepository;
    private final EffectStrategyRegistry strategyRegistry;

    public ExecuteAttackEffectHandler(AttackEffectRepositoryPort effectRepository,
                                      EffectStrategyRegistry strategyRegistry) {
        this.effectRepository = effectRepository;
        this.strategyRegistry = strategyRegistry;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        if (strategyRegistry != null && request.getAttack() != null) {
            for (AttackEffect effect : effectRepository.findByCardId(request.getAttackerCardId())) {
                if (!request.getAttack().getName().equals(effect.getAttackName())) {
                    continue;
                }
                EffectType type;
                try {
                    type = EffectType.valueOf(effect.getEffectType());
                } catch (IllegalArgumentException e) {
                    continue;
                }
                if (type.phase() != EffectType.Phase.POST_DAMAGE) {
                    continue;
                }
                strategyRegistry.resolve(type)
                    .apply(strategyRegistry.buildContext(request, effect));

                if (request.getContext() != null && request.getContext().isFinished()) {
                    return request.getResult();
                }
            }
        }
        return proceed(request);
    }
}
