package ar.edu.utn.frc.tup.piii.shop.dto;

import jakarta.validation.constraints.NotNull;

public record AddCoinsRequest(
        @NotNull long amount
) {
}
