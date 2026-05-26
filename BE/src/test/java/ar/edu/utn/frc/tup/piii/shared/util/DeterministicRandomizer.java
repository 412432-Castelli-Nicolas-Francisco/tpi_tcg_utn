package ar.edu.utn.frc.tup.piii.shared.util;

import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;

import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.List;
import java.util.Queue;

public class DeterministicRandomizer implements RandomizerPort {

    private final Queue<CoinResult> results;

    public DeterministicRandomizer(CoinResult... results) {
        this.results = new ArrayDeque<>(Arrays.asList(results));
    }

    @Override
    public void shuffle(List<?> list) {
    }

    @Override
    public CoinResult flipCoin() {
        return results.isEmpty() ? CoinResult.HEADS : results.poll();
    }
}
