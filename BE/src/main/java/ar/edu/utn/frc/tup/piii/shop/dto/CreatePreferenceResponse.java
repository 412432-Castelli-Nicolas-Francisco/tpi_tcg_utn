package ar.edu.utn.frc.tup.piii.shop.dto;

public record CreatePreferenceResponse(
        String checkoutUrl,
        Long localPaymentId
) {
}
