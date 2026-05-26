package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;

import java.util.List;

public class ApplyAttackerEffectsHandler extends AttackHandler {

    private static final String IGNORE_WEAKNESS = "IGNORE_WEAKNESS";
    private static final String IGNORE_RESISTANCE = "IGNORE_RESISTANCE";
    private static final String IGNORE_DEFENDER_EFFECTS = "IGNORE_DEFENDER_EFFECTS";

    private final CardHandlerRegistry registry;
    private final AttackEffectRepositoryPort effectRepository;

    public ApplyAttackerEffectsHandler(CardHandlerRegistry registry, AttackEffectRepositoryPort effectRepository) {
        this.registry = registry;
        this.effectRepository = effectRepository;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        applyStructuredIgnoreFlags(request);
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

    private void applyStructuredIgnoreFlags(AttackRequest request) {
        for (AttackEffect effect : effectRepository.findByCardId(request.getAttackerCardId())) {
            if (!request.getAttack().getName().equals(effect.getAttackName())) {
                continue;
            }
            switch (effect.getEffectType()) {
                case IGNORE_WEAKNESS -> request.setIgnoreWeakness(true);
                case IGNORE_RESISTANCE -> request.setIgnoreResistance(true);
                case IGNORE_DEFENDER_EFFECTS -> request.setIgnoreDefenderEffects(true);
                default -> {
                }
            }
        }
    }
}
