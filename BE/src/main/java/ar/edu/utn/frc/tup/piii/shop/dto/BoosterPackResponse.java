package ar.edu.utn.frc.tup.piii.shop.dto;

public record BoosterPackResponse(
        Long id,
        String name,
        String description,
        long priceCoins,
        int cardsPerPack,
        String elementType
) {
}
