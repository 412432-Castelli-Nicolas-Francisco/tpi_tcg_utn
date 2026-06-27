package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageStep;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageNarration;

import java.util.ArrayList;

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
            int before = request.getCurrentDamage();
            handler.onBeforeDamageApplied(request, request.getContext());
            int after = Math.max(0, request.getCurrentDamage());
            if (after != before) {
                @SuppressWarnings("unchecked")
                List<DamageStep> steps = (List<DamageStep>) request.getExtra().computeIfAbsent(
                    DamageNarration.DEFENDER_STEPS, ignored -> new ArrayList<DamageStep>());
                steps.add(DamageStep.builder()
                    .kind(after == 0 ? "PREVENT" : "REDUCE")
                    .sourceKey("CARD_EFFECT")
                    .amount(after - before).valueBefore(before).valueAfter(after)
                    .cardId(handler.getCardId())
                    .attackName(request.getAttack() == null ? "" : request.getAttack().getName())
                    .build());
            }
        }
        request.setCurrentDamage(Math.max(0, request.getCurrentDamage()));
        return proceed(request);
    }
}
