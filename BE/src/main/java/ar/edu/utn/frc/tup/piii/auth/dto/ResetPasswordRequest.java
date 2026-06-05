package ar.edu.utn.frc.tup.piii.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @Email @NotBlank String email,
        @NotBlank String code,
        @Size(min = 8) @NotBlank String newPassword
) {}
