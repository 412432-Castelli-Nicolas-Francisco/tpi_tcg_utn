package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

public class DiggersbyDigHandler extends PreventDamageNextOpponentTurnHandler {
    public DiggersbyDigHandler() {
        super("xy1-112", "Dig", "DIGGERSBY_DIG", "CLEAR_DIGGERSBY_DIG", -1, CoinResult.HEADS);
    }
}
