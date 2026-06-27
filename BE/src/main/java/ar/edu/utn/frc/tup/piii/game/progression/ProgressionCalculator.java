package ar.edu.utn.frc.tup.piii.game.progression;

public final class ProgressionCalculator {

    public static final int INITIAL_RATING = 1000;
    public static final int ELO_K = 32;
    public static final int DAILY_XP_CAP = 1000;
    public static final int SILVER_MIN_RATING    = 1100;
    public static final int GOLD_MIN_RATING      = 1250;
    public static final int DIAMOND_MIN_RATING   = 1450;
    public static final int CRIMSON_MIN_RATING   = 1700;
    public static final int IRIDESCENT_MIN_RATING = 2000;

    private ProgressionCalculator() {
    }

    public static RatingChange calculateWinnerRating(int winnerRating, int loserRating) {
        double winnerExpected = 1.0 / (1.0 + Math.pow(10.0, (loserRating - winnerRating) / 400.0));
        int newWinner = Math.max(0, (int) Math.round(winnerRating + ELO_K * (1.0 - winnerExpected)));
        int newLoser = Math.max(0, (int) Math.round(loserRating - ELO_K * (1.0 - winnerExpected)));
        return new RatingChange(newWinner, newLoser);
    }

    public static String leagueFor(int rating) {
        if (rating >= IRIDESCENT_MIN_RATING) return "IRIDESCENT";
        if (rating >= CRIMSON_MIN_RATING)    return "CRIMSON";
        if (rating >= DIAMOND_MIN_RATING)    return "DIAMOND";
        if (rating >= GOLD_MIN_RATING)       return "GOLD";
        if (rating >= SILVER_MIN_RATING)     return "SILVER";
        return "BRONZE";
    }

    public static int pointsToNextLeague(int rating) {
        return switch (leagueFor(rating)) {
            case "BRONZE"     -> SILVER_MIN_RATING    - rating;
            case "SILVER"     -> GOLD_MIN_RATING      - rating;
            case "GOLD"       -> DIAMOND_MIN_RATING   - rating;
            case "DIAMOND"    -> CRIMSON_MIN_RATING   - rating;
            case "CRIMSON"    -> IRIDESCENT_MIN_RATING - rating;
            default           -> 0;
        };
    }

    public static int baseXp(String matchType, boolean won, String endReason) {
        if (!won && isAbandonment(endReason)) {
            return 0;
        }
        return switch (matchType == null ? "" : matchType) {
            case "QUEUE" -> won ? 100 : 40;
            case "ROOM" -> won ? 50 : 20;
            case "PVE" -> won ? 30 : 15;
            default -> 0;
        };
    }

    public static int levelFor(long totalXp) {
        long remaining = Math.max(0, totalXp);
        int level = 1;
        long nextCost = 500;
        while (remaining >= nextCost) {
            remaining -= nextCost;
            level++;
            nextCost += 100;
        }
        return level;
    }

    private static boolean isAbandonment(String endReason) {
        if (endReason == null) {
            return false;
        }
        String normalized = endReason.toUpperCase();
        return normalized.contains("CONCE")
            || normalized.contains("TIMEOUT")
            || normalized.contains("DISCONNECT")
            || normalized.contains("ABANDON")
            || normalized.contains("RECONNECT_EXPIRED");
    }

    public record RatingChange(int winnerRating, int loserRating) {
    }
}
