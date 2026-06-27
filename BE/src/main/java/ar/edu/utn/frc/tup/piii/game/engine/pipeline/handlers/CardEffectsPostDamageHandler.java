package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;

import java.util.List;

public class CardEffectsPostDamageHandler extends AttackHandler {

    private final CardHandlerRegistry registry;

    public CardEffectsPostDamageHandler(CardHandlerRegistry registry) {
        this.registry = registry;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        if (request.getContext() != null && request.getContext().getBoard() != null) {
            List<CardHandler> handlers = request.getAttackerPlayerId() == null
                ? registry.getActiveHandlers(request.getContext().getBoard())
                : registry.getActiveHandlersOrdered(request.getContext().getBoard(), request.getAttackerPlayerId());
            for (CardHandler handler : handlers) {
                handler.onAfterDamageApplied(request, request.getContext());
            }
            if (request.getContext().isAwaitingEnergyMoveSelection()) {
                return request.getResult();
            }
        }
        return proceed(request);
    }
}
