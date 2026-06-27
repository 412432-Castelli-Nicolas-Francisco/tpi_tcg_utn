package ar.edu.utn.frc.tup.piii.users.dto;

import java.util.List;

public record UserProfileResponse(
        Long id,
        String username,
        String email,
        boolean emailVerified,
        String avatarUrl,
        String createdAt,

        long coinBalance,

        int totalGames,
        int wins,
        int losses,
        int draws,
        double winRate,

        int skillRating,
        String league,
        int rankingPoints,
        int pointsToNextLeague,

        List<RecentGameResponse> recentGames
) {}
