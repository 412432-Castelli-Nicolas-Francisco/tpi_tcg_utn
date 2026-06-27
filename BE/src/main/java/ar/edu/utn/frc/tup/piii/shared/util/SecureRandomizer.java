package ar.edu.utn.frc.tup.piii.shared.util;

import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;

import java.security.SecureRandom;
import java.util.Collections;
import java.util.List;

public class SecureRandomizer implements RandomizerPort {

    private final SecureRandom secureRandom = new SecureRandom();

    @Override
    public void shuffle(List<?> list) {
        Collections.shuffle(list, secureRandom);
    }

    @Override
    public CoinResult flipCoin() {
        return secureRandom.nextBoolean() ? CoinResult.HEADS : CoinResult.TAILS;
    }
}
