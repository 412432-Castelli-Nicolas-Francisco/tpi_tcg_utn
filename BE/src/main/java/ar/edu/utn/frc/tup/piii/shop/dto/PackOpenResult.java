package ar.edu.utn.frc.tup.piii.shop.dto;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;

import java.util.List;

public record PackOpenResult(
        List<CardResponse> cards,
        long newBalance
) {
}
