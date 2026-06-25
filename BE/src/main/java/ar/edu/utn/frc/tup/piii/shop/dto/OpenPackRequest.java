package ar.edu.utn.frc.tup.piii.shop.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record OpenPackRequest(
        @Min(1) @Max(10) int quantity
) {
    public OpenPackRequest() {
        this(1);
    }
}
