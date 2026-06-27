package ar.edu.utn.frc.tup.piii.shop.dto;

import java.time.LocalDateTime;

public record UserPaymentResponse(
        Long paymentId,
        long amount,
        String currency,
        String status,
        LocalDateTime createdAt,
        String mpEventId,
        String description
) {}
