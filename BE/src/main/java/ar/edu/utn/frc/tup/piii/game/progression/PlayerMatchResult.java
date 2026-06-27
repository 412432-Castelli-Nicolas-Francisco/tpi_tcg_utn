package ar.edu.utn.frc.tup.piii.game.progression;

import java.util.LinkedHashMap;
import java.util.Map;

public record PlayerMatchResult(
    Long userId,
    String result,
    int ratingBefore,
    int ratingAfter,
    String leagueBefore,
    String leagueAfter,
    int baseXp,
    int koXp,
    int requestedXp,
    int awardedXp,
    int dailyXp,
    int dailyCap,
    long experienceBefore,
    long experienceAfter,
    int levelBefore,
    int levelAfter
) {
    public int ratingDelta() {
        return ratingAfter - ratingBefore;
    }

    public Map<String, Object> toPayload() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("result", result);
        payload.put("ratingBefore", ratingBefore);
        payload.put("ratingAfter", ratingAfter);
        payload.put("ratingDelta", ratingDelta());
        payload.put("leagueBefore", leagueBefore);
        payload.put("leagueAfter", leagueAfter);
        payload.put("baseXp", baseXp);
        payload.put("koXp", koXp);
        payload.put("requestedXp", requestedXp);
        payload.put("awardedXp", awardedXp);
        payload.put("dailyXp", dailyXp);
        payload.put("dailyCap", dailyCap);
        payload.put("experienceBefore", experienceBefore);
        payload.put("experienceAfter", experienceAfter);
        payload.put("levelBefore", levelBefore);
        payload.put("levelAfter", levelAfter);
        return payload;
    }
}
