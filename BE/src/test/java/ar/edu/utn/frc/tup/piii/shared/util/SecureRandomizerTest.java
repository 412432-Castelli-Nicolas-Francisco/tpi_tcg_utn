package ar.edu.utn.frc.tup.piii.shared.util;

import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SecureRandomizerTest {

    @Test
    void shuffle_modifies_list_order_over_many_runs() {
        SecureRandomizer randomizer = new SecureRandomizer();
        List<Integer> original = List.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
        boolean sawDifferent = false;
        for (int i = 0; i < 20; i++) {
            List<Integer> list = new ArrayList<>(original);
            randomizer.shuffle(list);
            if (!list.equals(original)) {
                sawDifferent = true;
                break;
            }
        }
        assertThat(sawDifferent).isTrue();
    }

    @Test
    void flipCoin_returns_heads_or_tails() {
        SecureRandomizer randomizer = new SecureRandomizer();
        boolean sawHeads = false;
        boolean sawTails = false;
        for (int i = 0; i < 100; i++) {
            CoinResult result = randomizer.flipCoin();
            assertThat(result).isIn(CoinResult.HEADS, CoinResult.TAILS);
            if (result == CoinResult.HEADS) sawHeads = true;
            if (result == CoinResult.TAILS) sawTails = true;
        }
        assertThat(sawHeads).isTrue();
        assertThat(sawTails).isTrue();
    }
}
