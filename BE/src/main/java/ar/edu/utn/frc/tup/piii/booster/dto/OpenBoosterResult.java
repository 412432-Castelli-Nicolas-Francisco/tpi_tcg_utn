package ar.edu.utn.frc.tup.piii.booster.dto;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;

import java.util.List;

public record OpenBoosterResult(
        List<CardResponse> cards,
        String nextCooldown
) {
}
