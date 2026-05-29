package ar.edu.utn.frc.tup.piii.auth.dto;

import jakarta.validation.constraints.NotNull;

public record Toggle2FARequest(@NotNull Boolean enabled) {}
