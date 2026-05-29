package ar.edu.utn.frc.tup.piii.shop.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentHistoryResponse(
        Long id,
        String packageName,
        long coinsAmount,
        BigDecimal priceArs,
        LocalDateTime createdAt
) {}
