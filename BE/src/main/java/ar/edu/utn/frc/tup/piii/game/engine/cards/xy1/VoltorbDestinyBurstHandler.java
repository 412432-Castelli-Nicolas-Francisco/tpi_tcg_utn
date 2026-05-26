package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.KnockOutContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.Map;

public class VoltorbDestinyBurstHandler extends Xy1CardHandler {

    @Override
    public String getCardId() {
        return "xy1-44";
    }

    @Override
    public void onKnockedOut(KnockOutContext knockOutCtx, GameContext ctx) {
        if (!hasCard(knockOutCtx.getKnockedOut(), getCardId())
            || knockOutCtx.getAttacker() == null
            || flipCoin(ctx, "Destiny Burst") != CoinResult.HEADS) {
            return;
        }
        knockOutCtx.getAttacker().applyDamage(50);
        publishDamage(ctx, knockOutCtx);
    }

    private void publishDamage(GameContext ctx, KnockOutContext knockOutCtx) {
        if (ctx == null) {
            return;
        }
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("DAMAGE_DEALT")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "attackerId", knockOutCtx.getKnockedOut().getInstanceId(),
                "defenderId", knockOutCtx.getAttacker().getInstanceId(),
                "baseDamage", 0,
                "bonusDamage", 0,
                "weaknessApplied", false,
                "resistanceApplied", false,
                "finalDamage", 50,
                "direct", true
            ))
            .build());
    }
}
