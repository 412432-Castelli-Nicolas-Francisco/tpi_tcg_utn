package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

/** Attaches a fixed number of Basic Energy cards from the discard pile to the Bench. */
public class AttachDiscardEnergyStrategy implements AttackEffectStrategy {

    @Override
    public EffectType type() {
        return EffectType.ATTACH_DISCARD_ENERGY;
    }

    @Override
    public void apply(EffectContext ctx) {
        int count = ctx.params().path("count").asInt(0);
        String energyType = ctx.params().path("energyType").asText("ANY");
        DiscardEnergyAttachSupport.reserveAndRequest(
            ctx, count, energyType, DiscardEnergyAttachSupport.FIXED, 0);
    }
}
