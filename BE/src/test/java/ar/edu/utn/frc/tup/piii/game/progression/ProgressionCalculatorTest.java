package ar.edu.utn.frc.tup.piii.game.progression;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ProgressionCalculatorTest {

    @Test
    void equalRatingsMoveSixteenPoints() {
        ProgressionCalculator.RatingChange change =
            ProgressionCalculator.calculateWinnerRating(1000, 1000);

        assertThat(change.winnerRating()).isEqualTo(1016);
        assertThat(change.loserRating()).isEqualTo(984);
    }

    @Test
    void leaguesAllowPromotionAndDescent() {
        assertThat(ProgressionCalculator.leagueFor(1199)).isEqualTo("BRONZE");
        assertThat(ProgressionCalculator.leagueFor(1200)).isEqualTo("SILVER");
        assertThat(ProgressionCalculator.leagueFor(1500)).isEqualTo("GOLD");
    }

    @Test
    void levelCurveUsesIncreasingCost() {
        assertThat(ProgressionCalculator.levelFor(499)).isEqualTo(1);
        assertThat(ProgressionCalculator.levelFor(500)).isEqualTo(2);
        assertThat(ProgressionCalculator.levelFor(1099)).isEqualTo(2);
        assertThat(ProgressionCalculator.levelFor(1100)).isEqualTo(3);
    }

    @Test
    void abandoningLoserGetsZeroBaseXp() {
        assertThat(ProgressionCalculator.baseXp("QUEUE", false, "CONCEDED")).isZero();
        assertThat(ProgressionCalculator.baseXp("QUEUE", true, "CONCEDED")).isEqualTo(100);
    }
}
