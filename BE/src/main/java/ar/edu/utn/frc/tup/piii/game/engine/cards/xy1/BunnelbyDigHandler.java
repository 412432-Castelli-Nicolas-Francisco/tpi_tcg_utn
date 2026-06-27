package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

public class BunnelbyDigHandler extends PreventDamageNextOpponentTurnHandler {
    public BunnelbyDigHandler() {
        super("xy1-111", "Dig", "BUNNELBY_DIG", "CLEAR_BUNNELBY_DIG", -1, CoinResult.HEADS);
    }
}
