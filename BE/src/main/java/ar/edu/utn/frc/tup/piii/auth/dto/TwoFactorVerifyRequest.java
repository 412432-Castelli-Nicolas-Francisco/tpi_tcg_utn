package ar.edu.utn.frc.tup.piii.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TwoFactorVerifyRequest(
        @NotBlank String verificationToken,
        @NotBlank @Size(min = 6, max = 6) String code
) {}
