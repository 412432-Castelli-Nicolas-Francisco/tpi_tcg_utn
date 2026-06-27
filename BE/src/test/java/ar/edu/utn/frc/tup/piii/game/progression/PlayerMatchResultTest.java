package ar.edu.utn.frc.tup.piii.game.progression;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class PlayerMatchResultTest {

    private PlayerMatchResult buildResult(
            int ratingBefore, int ratingAfter,
            String leagueBefore, String leagueAfter,
            int baseXp, int koXp, int requestedXp, int awardedXp,
            int dailyXp, int dailyCap,
            long expBefore, long expAfter,
            int lvlBefore, int lvlAfter) {
        return new PlayerMatchResult(
                1L, "WIN",
                ratingBefore, ratingAfter,
                leagueBefore, leagueAfter,
                baseXp, koXp, requestedXp, awardedXp,
                dailyXp, dailyCap,
                expBefore, expAfter,
                lvlBefore, lvlAfter
        );
    }

    // ── ratingDelta ─────────────────────────────────────────────────────

    @Test
    void ratingDelta_returnsPositiveDelta_onWin() {
        PlayerMatchResult result = buildResult(1000, 1025, "Bronze", "Bronze",
                50, 10, 60, 60, 60, 500, 0, 60, 1, 1);

        assertThat(result.ratingDelta()).isEqualTo(25);
    }

    @Test
    void ratingDelta_returnsNegativeDelta_onLoss() {
        PlayerMatchResult result = new PlayerMatchResult(
                2L, "LOSS",
                1200, 1180,
                "Silver", "Silver",
                20, 0, 20, 20,
                20, 500,
                1000, 1020,
                5, 5
        );

        assertThat(result.ratingDelta()).isEqualTo(-20);
    }

    @Test
    void ratingDelta_returnsZero_onDraw() {
        PlayerMatchResult result = new PlayerMatchResult(
                3L, "DRAW",
                1100, 1100,
                "Silver", "Silver",
                10, 0, 10, 10,
                10, 500,
                500, 510,
                3, 3
        );

        assertThat(result.ratingDelta()).isZero();
    }

    // ── toPayload ───────────────────────────────────────────────────────

    @Test
    void toPayload_containsAllExpectedKeys() {
        PlayerMatchResult result = buildResult(1000, 1025, "Bronze", "Silver",
                50, 10, 60, 55, 55, 500, 100, 155, 1, 2);

        Map<String, Object> payload = result.toPayload();

        assertThat(payload).containsKeys(
                "result", "ratingBefore", "ratingAfter", "ratingDelta",
                "leagueBefore", "leagueAfter",
                "baseXp", "koXp", "requestedXp", "awardedXp",
                "dailyXp", "dailyCap",
                "experienceBefore", "experienceAfter",
                "levelBefore", "levelAfter"
        );
    }

    @Test
    void toPayload_containsCorrectValues() {
        PlayerMatchResult result = new PlayerMatchResult(
                1L, "WIN",
                1000, 1030,
                "Bronze", "Silver",
                50, 15, 65, 60,
                60, 500,
                200, 260,
                2, 3
        );

        Map<String, Object> payload = result.toPayload();

        assertThat(payload.get("result")).isEqualTo("WIN");
        assertThat(payload.get("ratingBefore")).isEqualTo(1000);
        assertThat(payload.get("ratingAfter")).isEqualTo(1030);
        assertThat(payload.get("ratingDelta")).isEqualTo(30);
        assertThat(payload.get("leagueBefore")).isEqualTo("Bronze");
        assertThat(payload.get("leagueAfter")).isEqualTo("Silver");
        assertThat(payload.get("baseXp")).isEqualTo(50);
        assertThat(payload.get("koXp")).isEqualTo(15);
        assertThat(payload.get("requestedXp")).isEqualTo(65);
        assertThat(payload.get("awardedXp")).isEqualTo(60);
        assertThat(payload.get("dailyXp")).isEqualTo(60);
        assertThat(payload.get("dailyCap")).isEqualTo(500);
        assertThat(payload.get("experienceBefore")).isEqualTo(200L);
        assertThat(payload.get("experienceAfter")).isEqualTo(260L);
        assertThat(payload.get("levelBefore")).isEqualTo(2);
        assertThat(payload.get("levelAfter")).isEqualTo(3);
    }

    @Test
    void toPayload_ratingDeltaIsConsistentWithAccessor() {
        PlayerMatchResult result = buildResult(1500, 1475, "Gold", "Gold",
                30, 5, 35, 35, 35, 500, 900, 935, 8, 8);

        Map<String, Object> payload = result.toPayload();

        assertThat(payload.get("ratingDelta")).isEqualTo(result.ratingDelta());
    }

    @Test
    void toPayload_preservesInsertionOrder() {
        PlayerMatchResult result = buildResult(1000, 1010, "Bronze", "Bronze",
                10, 0, 10, 10, 10, 500, 0, 10, 1, 1);

        Map<String, Object> payload = result.toPayload();

        // LinkedHashMap preserves insertion order
        String[] expectedOrder = {
                "result", "ratingBefore", "ratingAfter", "ratingDelta",
                "leagueBefore", "leagueAfter",
                "baseXp", "koXp", "requestedXp", "awardedXp",
                "dailyXp", "dailyCap",
                "experienceBefore", "experienceAfter",
                "levelBefore", "levelAfter"
        };
        assertThat(payload.keySet()).containsExactly(expectedOrder);
    }

    // ── record accessors ────────────────────────────────────────────────

    @Test
    void recordAccessors_returnCorrectValues() {
        PlayerMatchResult result = new PlayerMatchResult(
                42L, "WIN",
                1000, 1050,
                "Bronze", "Silver",
                50, 20, 70, 65,
                65, 500,
                300, 365,
                3, 4
        );

        assertThat(result.userId()).isEqualTo(42L);
        assertThat(result.result()).isEqualTo("WIN");
        assertThat(result.ratingBefore()).isEqualTo(1000);
        assertThat(result.ratingAfter()).isEqualTo(1050);
        assertThat(result.leagueBefore()).isEqualTo("Bronze");
        assertThat(result.leagueAfter()).isEqualTo("Silver");
        assertThat(result.baseXp()).isEqualTo(50);
        assertThat(result.koXp()).isEqualTo(20);
        assertThat(result.requestedXp()).isEqualTo(70);
        assertThat(result.awardedXp()).isEqualTo(65);
        assertThat(result.dailyXp()).isEqualTo(65);
        assertThat(result.dailyCap()).isEqualTo(500);
        assertThat(result.experienceBefore()).isEqualTo(300L);
        assertThat(result.experienceAfter()).isEqualTo(365L);
        assertThat(result.levelBefore()).isEqualTo(3);
        assertThat(result.levelAfter()).isEqualTo(4);
    }

    @Test
    void equals_sameValues_areEqual() {
        PlayerMatchResult a = buildResult(1000, 1025, "Bronze", "Bronze",
                50, 10, 60, 60, 60, 500, 0, 60, 1, 1);
        PlayerMatchResult b = buildResult(1000, 1025, "Bronze", "Bronze",
                50, 10, 60, 60, 60, 500, 0, 60, 1, 1);

        assertThat(a).isEqualTo(b);
        assertThat(a.hashCode()).isEqualTo(b.hashCode());
    }

    @Test
    void equals_differentValues_areNotEqual() {
        PlayerMatchResult a = buildResult(1000, 1025, "Bronze", "Bronze",
                50, 10, 60, 60, 60, 500, 0, 60, 1, 1);
        PlayerMatchResult b = buildResult(1000, 1030, "Bronze", "Silver",
                50, 10, 60, 60, 60, 500, 0, 60, 1, 2);

        assertThat(a).isNotEqualTo(b);
    }

    @Test
    void toString_containsResult() {
        PlayerMatchResult result = buildResult(1000, 1025, "Bronze", "Bronze",
                50, 10, 60, 60, 60, 500, 0, 60, 1, 1);

        assertThat(result.toString()).contains("WIN");
    }
}
