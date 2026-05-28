package ar.edu.utn.frc.tup.piii.game.engine.cards.importer;

import com.fasterxml.jackson.databind.JsonNode;

public record ParsedAttackEffect(
    String cardId,
    String attackName,
    String effectType,
    JsonNode params
) {
}
