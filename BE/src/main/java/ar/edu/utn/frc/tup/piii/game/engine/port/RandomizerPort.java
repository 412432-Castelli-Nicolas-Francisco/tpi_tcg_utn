package ar.edu.utn.frc.tup.piii.game.engine.port;

import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;

import java.util.List;

public interface RandomizerPort {

    void shuffle(List<?> list);

    CoinResult flipCoin();
}
