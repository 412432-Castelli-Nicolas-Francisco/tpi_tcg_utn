package ar.edu.utn.frc.tup.piii.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank
        String usernameOrEmail,

        @NotBlank
        String password,

        boolean rememberMe
) {}
