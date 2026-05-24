package ar.edu.utn.frc.tup.piii.auth.dto;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        long expiresIn
) {}
