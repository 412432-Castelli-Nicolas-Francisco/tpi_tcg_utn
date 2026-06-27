package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageNarration;

import java.util.HashMap;
import java.util.Map;

public class DealDamageHandler extends AttackHandler {

    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";

    @Override
    public AttackResult handle(AttackRequest request) {
        int finalDamage = Math.max(0, request.getCurrentDamage());
        request.getResult().setFinalDamage(finalDamage);
        request.getResult().setDirect(false);

        if (finalDamage > 0) {
            request.getDefender().applyDamage(finalDamage);
            request.markDamaged(request.getDefender());
        }

        // Emit for any attack that had printed damage, even if reduced to 0 by tools/resistance.
        // Pure-effect attacks (baseDamage = 0) are excluded to avoid spurious events.
        if (finalDamage > 0 || request.getBaseDamage() > 0
            || Boolean.TRUE.equals(request.getExtra().get("narrationPrevented"))) {
            publishDamageDealt(request, finalDamage, false);
        }
        return proceed(request);
    }

    private void publishDamageDealt(AttackRequest request, int finalDamage, boolean direct) {
        GameContext context = request.getContext();
        if (context == null) {
            return;
        }
        Map<String, Object> payload = new HashMap<>();
        payload.put("attackerId", safeValue(request.getAttacker().getInstanceId()));
        payload.put("defenderId", safeValue(request.getDefender().getInstanceId()));
        payload.put("baseDamage", request.getBaseDamage());
        payload.put("bonusDamage", request.getBonusDamage());
        payload.put("damageSteps", DamageNarration.forAttack(request, finalDamage));
        payload.put("flatDamageModifier", request.getFlatDamageModifier());
        payload.put("damageBeforeWeaknessResistance", request.damageBeforeWeaknessAndResistance());
        payload.put("weaknessDamageAdded", numericExtra(request, "weaknessDamageAdded"));
        payload.put("resistanceDamageReduced", numericExtra(request, "resistanceDamageReduced"));
        payload.put("modifierSourceCardId", request.getFlatDamageModifier() != 0
            ? safeValue(request.getAttacker().getAttachedTool()) : "");
        payload.put("weaknessApplied", request.getResult().isWeaknessApplied());
        payload.put("resistanceApplied", request.getResult().isResistanceApplied());
        payload.put("finalDamage", finalDamage);
        payload.put("direct", direct);
        context.enqueueEvent(GameEvent.builder()
            .eventType(DAMAGE_DEALT)
            .gameId(context.getGameId())
            .payload(payload)
            .build());
    }

    private int numericExtra(AttackRequest request, String key) {
        Object value = request.getExtra() == null ? null : request.getExtra().get(key);
        return value instanceof Number number ? number.intValue() : 0;
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
