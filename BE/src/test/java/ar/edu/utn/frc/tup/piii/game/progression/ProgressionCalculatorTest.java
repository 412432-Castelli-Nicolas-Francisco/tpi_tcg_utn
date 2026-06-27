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
        assertThat(ProgressionCalculator.leagueFor(1099)).isEqualTo("BRONZE");
        assertThat(ProgressionCalculator.leagueFor(1100)).isEqualTo("SILVER");
        assertThat(ProgressionCalculator.leagueFor(1250)).isEqualTo("GOLD");
        assertThat(ProgressionCalculator.leagueFor(1450)).isEqualTo("DIAMOND");
        assertThat(ProgressionCalculator.leagueFor(1700)).isEqualTo("CRIMSON");
        assertThat(ProgressionCalculator.leagueFor(2000)).isEqualTo("IRIDESCENT");
    }

    @Test
    void pointsToNextLeagueUseTheSameThresholds() {
        assertThat(ProgressionCalculator.pointsToNextLeague(1099)).isEqualTo(1);
        assertThat(ProgressionCalculator.pointsToNextLeague(1100)).isEqualTo(150);
        assertThat(ProgressionCalculator.pointsToNextLeague(1249)).isEqualTo(1);
        assertThat(ProgressionCalculator.pointsToNextLeague(1250)).isEqualTo(200);
        assertThat(ProgressionCalculator.pointsToNextLeague(1449)).isEqualTo(1);
        assertThat(ProgressionCalculator.pointsToNextLeague(1450)).isEqualTo(250);
        assertThat(ProgressionCalculator.pointsToNextLeague(1699)).isEqualTo(1);
        assertThat(ProgressionCalculator.pointsToNextLeague(1700)).isEqualTo(300);
        assertThat(ProgressionCalculator.pointsToNextLeague(1999)).isEqualTo(1);
        assertThat(ProgressionCalculator.pointsToNextLeague(2000)).isZero();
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
