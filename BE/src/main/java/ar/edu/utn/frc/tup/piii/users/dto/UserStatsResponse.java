package ar.edu.utn.frc.tup.piii.users.dto;

public record UserStatsResponse(
        int wins,
        int losses,
        int draws,
        double winRate,
        int skillRating,
        int rankingPoints,
        String league
) {
}
