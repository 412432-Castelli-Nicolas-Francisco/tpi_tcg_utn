package ar.edu.utn.frc.tup.piii.users.dto;

public record LeaderboardEntryResponse(
        int rank,
        Long userId,
        String username,
        int wins,
        int losses,
        int draws,
        double winRate,
        int skillRating,
        String league
) {
}
