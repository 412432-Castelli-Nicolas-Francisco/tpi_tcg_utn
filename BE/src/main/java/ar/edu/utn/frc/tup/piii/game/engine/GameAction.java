package ar.edu.utn.frc.tup.piii.game.engine;

import java.util.Map;

public record GameAction(
    ActionType type,
    Long playerId,
    String cardId,
    String targetPokemonId,
    String attackName,
    Map<String, Object> extra
) {
}
