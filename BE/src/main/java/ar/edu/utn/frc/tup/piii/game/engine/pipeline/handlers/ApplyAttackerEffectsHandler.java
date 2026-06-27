package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.EffectStrategyRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.EffectType;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;

import java.util.List;

/**
 * Step 3 in AttackPipeline — runs PRE_DAMAGE effect strategies and CardHandler
 * onBeforeWeaknessCalculation hooks. After this step, the request carries:
 *   - final ignoreWeakness / ignoreResistance / ignoreDefenderEffects flags
 *   - final bonusDamage (from coin flips, energy/bench multipliers, conditional bonuses)
 *
 * Strict ordering: PRE_DAMAGE strategies run BEFORE CardHandler hooks so handler
 * logic (e.g. Greninja Mist Slash bypass) sees the up-to-date flags.
 */
public class ApplyAttackerEffectsHandler extends AttackHandler {

    private final CardHandlerRegistry registry;
    private final AttackEffectRepositoryPort effectRepository;
    private final EffectStrategyRegistry strategyRegistry;

    public ApplyAttackerEffectsHandler(CardHandlerRegistry registry,
                                       AttackEffectRepositoryPort effectRepository,
                                       EffectStrategyRegistry strategyRegistry) {
        this.registry = registry;
        this.effectRepository = effectRepository;
        this.strategyRegistry = strategyRegistry;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        applyPreDamageStrategies(request);

        if (request.getContext() != null && request.getContext().getBoard() != null) {
            List<CardHandler> handlers = request.getAttackerPlayerId() == null
                ? registry.getActiveHandlers(request.getContext().getBoard())
                : registry.getActiveHandlersOrdered(request.getContext().getBoard(), request.getAttackerPlayerId());
            for (CardHandler handler : handlers) {
                handler.onBeforeWeaknessCalculation(request, request.getContext());
            }
        }
        request.setCurrentDamage(request.damageBeforeWeaknessAndResistance());
        request.getResult().setBonusDamage(request.getBonusDamage());
        return proceed(request);
    }

    private void applyPreDamageStrategies(AttackRequest request) {
        if (strategyRegistry == null || request.getAttack() == null) {
            return;
        }
        for (AttackEffect effect : effectRepository.findByCardId(request.getAttackerCardId())) {
            if (!request.getAttack().getName().equals(effect.getAttackName())) {
                continue;
            }
            EffectType type;
            try {
                type = EffectType.valueOf(effect.getEffectType());
            } catch (IllegalArgumentException e) {
                // Unknown type in DB — log and skip rather than abort the attack.
                continue;
            }
            if (type.phase() != EffectType.Phase.PRE_DAMAGE) {
                continue;
            }
            strategyRegistry.resolve(type)
                .apply(strategyRegistry.buildContext(request, effect));
        }
    }
}
