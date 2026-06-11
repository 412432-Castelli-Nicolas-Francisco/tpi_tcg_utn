package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;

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
        if (finalDamage > 0 || request.getBaseDamage() > 0) {
            publishDamageDealt(request, finalDamage, false);
        }
        return proceed(request);
    }

    private void publishDamageDealt(AttackRequest request, int finalDamage, boolean direct) {
        GameContext context = request.getContext();
        if (context == null) {
            return;
        }
        context.enqueueEvent(GameEvent.builder()
            .eventType(DAMAGE_DEALT)
            .gameId(context.getGameId())
            .payload(Map.of(
                "attackerId", safeValue(request.getAttacker().getInstanceId()),
                "defenderId", safeValue(request.getDefender().getInstanceId()),
                "baseDamage", request.getBaseDamage(),
                "bonusDamage", request.getBonusDamage(),
                "weaknessApplied", request.getResult().isWeaknessApplied(),
                "resistanceApplied", request.getResult().isResistanceApplied(),
                "finalDamage", finalDamage,
                "direct", direct
            ))
            .build());
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
