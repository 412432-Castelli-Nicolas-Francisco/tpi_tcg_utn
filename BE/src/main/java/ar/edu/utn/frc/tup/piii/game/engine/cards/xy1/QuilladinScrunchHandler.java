package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

public class QuilladinScrunchHandler extends PreventDamageNextOpponentTurnHandler {
    public QuilladinScrunchHandler() {
        super("xy1-13", "Scrunch", "QUILLADIN_SCRUNCH", "CLEAR_QUILLADIN_SCRUNCH", -1, CoinResult.HEADS);
    }
}
