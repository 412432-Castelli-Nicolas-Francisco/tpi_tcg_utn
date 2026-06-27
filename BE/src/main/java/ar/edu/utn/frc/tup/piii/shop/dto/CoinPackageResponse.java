package ar.edu.utn.frc.tup.piii.shop.dto;

import java.math.BigDecimal;

public record CoinPackageResponse(
        String id,
        String name,
        long coins,
        BigDecimal priceArs
) {
}
