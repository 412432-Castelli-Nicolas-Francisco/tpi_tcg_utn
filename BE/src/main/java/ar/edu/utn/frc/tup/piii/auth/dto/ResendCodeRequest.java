package ar.edu.utn.frc.tup.piii.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record ResendCodeRequest(
        @NotBlank @Email
        String email
) {}
