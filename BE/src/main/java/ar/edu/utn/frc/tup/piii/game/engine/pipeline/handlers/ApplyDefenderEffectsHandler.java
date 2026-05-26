package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;

import java.util.List;

public class ApplyDefenderEffectsHandler extends AttackHandler {

    private final CardHandlerRegistry registry;

    public ApplyDefenderEffectsHandler(CardHandlerRegistry registry) {
        this.registry = registry;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        if (request.isDirect() || request.isTargetBenched() || request.isIgnoreDefenderEffects()
            || request.getContext() == null || request.getContext().getBoard() == null) {
            return proceed(request);
        }

        List<CardHandler> handlers = request.getAttackerPlayerId() == null
            ? registry.getActiveHandlers(request.getContext().getBoard())
            : registry.getActiveHandlersOrdered(request.getContext().getBoard(), request.getAttackerPlayerId());
        for (CardHandler handler : handlers) {
            handler.onBeforeDamageApplied(request, request.getContext());
        }
        request.setCurrentDamage(Math.max(0, request.getCurrentDamage()));
        return proceed(request);
    }
}
