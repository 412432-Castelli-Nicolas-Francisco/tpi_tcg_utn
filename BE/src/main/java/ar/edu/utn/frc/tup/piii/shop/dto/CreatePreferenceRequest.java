package ar.edu.utn.frc.tup.piii.shop.dto;

import jakarta.validation.constraints.NotBlank;

public record CreatePreferenceRequest(
        @NotBlank String coinPackageId
) {
}
