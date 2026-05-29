package ar.edu.utn.frc.tup.piii.auth.dto;

public record UserResponse(
        Long id,
        String username,
        String email,
        boolean emailVerified,
        long virtualCurrencyBalance,
        int skillRating,
        int wins,
        int losses,
        int draws
) {}
