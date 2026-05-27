package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import lombok.extern.slf4j.Slf4j;

/**
 * POJO service — no Spring annotations.
 * Serializes/deserializes GameContext to/from a JSON string for snapshot persistence.
 *
 * After deserialization, the returned GameContext has:
 *   - randomizer = null  (re-injected by GameEngine.loadContext())
 *   - currentState = null  (rebuilt by GameEngine.loadContext() using currentStateName)
 *   - currentStateName = the name of the state (e.g. "MAIN_PHASE")
 */
@Slf4j
public class GameSnapshotService {

    private final ObjectMapper objectMapper;

    public GameSnapshotService() {
        this.objectMapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    public GameSnapshotService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String serialize(GameContext ctx) {
        try {
            return objectMapper.writeValueAsString(ctx);
        } catch (Exception e) {
            log.error("Failed to serialize GameContext for game {}: {}", ctx.getGameId(), e.getMessage(), e);
            throw new IllegalStateException("Cannot serialize GameContext: " + e.getMessage(), e);
        }
    }

    public GameContext deserialize(String json) {
        try {
            return objectMapper.readValue(json, GameContext.class);
        } catch (Exception e) {
            log.error("Failed to deserialize GameContext: {}", e.getMessage(), e);
            throw new IllegalStateException("Cannot deserialize GameContext: " + e.getMessage(), e);
        }
    }
}
