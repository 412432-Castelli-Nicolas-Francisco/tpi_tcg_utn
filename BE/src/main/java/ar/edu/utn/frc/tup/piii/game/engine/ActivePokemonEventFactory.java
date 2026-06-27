package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;

import java.util.Map;

public final class ActivePokemonEventFactory {

    public static final String EVENT_TYPE = "ACTIVE_POKEMON_ENTERED";

    public static final String SOURCE_SETUP = "SETUP";
    public static final String SOURCE_REPLACEMENT = "REPLACEMENT";
    public static final String SOURCE_RETREAT = "RETREAT";
    public static final String SOURCE_SWITCH = "SWITCH";
    public static final String SOURCE_EVOLUTION_ACTIVE = "EVOLUTION_ACTIVE";

    private ActivePokemonEventFactory() {
    }

    public static GameEvent entered(Long gameId, Long playerId, InPlayPokemon pokemon, String source) {
        return GameEvent.builder()
            .eventType(EVENT_TYPE)
            .gameId(gameId)
            .payload(Map.of(
                "playerId", playerId,
                "cardId", safe(pokemon.getCardId()),
                "pokemonName", safe(pokemon.getName()),
                "instanceId", safe(pokemon.getInstanceId()),
                "source", source
            ))
            .build();
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }
}
