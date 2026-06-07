package ar.edu.utn.frc.tup.piii.users.dto;

public record PublicProfileResponse(
        String username,
        String avatarUrl,
        String createdAt,
        int wins,
        int losses,
        double winRate,
        int skillRating,
        String league
) {}
