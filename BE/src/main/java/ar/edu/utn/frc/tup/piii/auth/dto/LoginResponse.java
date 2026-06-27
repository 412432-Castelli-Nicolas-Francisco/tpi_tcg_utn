package ar.edu.utn.frc.tup.piii.auth.dto;

public record LoginResponse(
        Boolean requires2FA,
        String verificationToken,
        String accessToken,
        String refreshToken,
        Long expiresIn
) {
    public static LoginResponse tokens(AuthResponse r) {
        return new LoginResponse(false, null, r.accessToken(), r.refreshToken(), r.expiresIn());
    }

    public static LoginResponse challenge(String verificationToken) {
        return new LoginResponse(true, verificationToken, null, null, null);
    }
}
