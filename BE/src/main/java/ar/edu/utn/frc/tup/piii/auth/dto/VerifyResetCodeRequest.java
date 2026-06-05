package ar.edu.utn.frc.tup.piii.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record VerifyResetCodeRequest(
        @Email @NotBlank String email,
        @NotBlank String code
) {}
