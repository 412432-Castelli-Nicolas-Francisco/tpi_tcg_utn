package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GameSnapshotServiceTest {

    private GameSnapshotService service;

    @BeforeEach
    void setUp() {
        service = new GameSnapshotService();
    }

    // ── serialize ─────────────────────────────────────────────────────────────

    @Test
    void serialize_returns_non_null_json_string() {
        // Given
        GameContext ctx = GameContext.builder().gameId(1L).build();

        // When
        String json = service.serialize(ctx);

        // Then
        assertThat(json).isNotNull().isNotBlank();
    }

    @Test
    void serialize_includes_game_id_and_state_name() throws Exception {
        // Given
        GameContext ctx = GameContext.builder()
            .gameId(42L)
            .currentStateName("MAIN_PHASE")
            .turnNumber(3)
            .build();

        // When
        String json = service.serialize(ctx);
        JsonNode node = new ObjectMapper().readTree(json);

        // Then
        assertThat(node.get("gameId").asLong()).isEqualTo(42L);
        assertThat(node.get("currentStateName").asText()).isEqualTo("MAIN_PHASE");
        assertThat(node.get("turnNumber").asInt()).isEqualTo(3);
    }

    @Test
    void serialize_excludes_json_ignore_fields() throws Exception {
        // Given
        GameContext ctx = GameContext.builder().gameId(1L).build();

        // When
        String json = service.serialize(ctx);
        JsonNode node = new ObjectMapper().readTree(json);

        // Then — @JsonIgnore fields must not appear in the snapshot
        assertThat(node.has("randomizer")).isFalse();
        assertThat(node.has("currentState")).isFalse();
        assertThat(node.has("attackPipeline")).isFalse();
        assertThat(node.has("energyProfileLookup")).isFalse();
    }

    @Test
    void serialize_throws_illegal_state_on_mapper_failure() throws Exception {
        // Given
        ObjectMapper failingMapper = mock(ObjectMapper.class);
        when(failingMapper.writeValueAsString(any()))
            .thenThrow(new JsonProcessingException("simulated failure") {});
        GameSnapshotService failingService = new GameSnapshotService(failingMapper);
        GameContext ctx = GameContext.builder().gameId(1L).build();

        // When / Then
        assertThatThrownBy(() -> failingService.serialize(ctx))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("Cannot serialize GameContext");
    }

    // ── deserialize ───────────────────────────────────────────────────────────

    @Test
    void deserialize_returns_context_with_correct_fields() {
        // Given
        GameContext original = GameContext.builder()
            .gameId(7L)
            .currentStateName("DRAW_PHASE")
            .player1Id(10L)
            .player2Id(20L)
            .turnNumber(5)
            .finished(false)
            .build();
        String json = service.serialize(original);

        // When
        GameContext restored = service.deserialize(json);

        // Then
        assertThat(restored.getGameId()).isEqualTo(7L);
        assertThat(restored.getCurrentStateName()).isEqualTo("DRAW_PHASE");
        assertThat(restored.getPlayer1Id()).isEqualTo(10L);
        assertThat(restored.getPlayer2Id()).isEqualTo(20L);
        assertThat(restored.getTurnNumber()).isEqualTo(5);
        assertThat(restored.isFinished()).isFalse();
    }

    @Test
    void deserialize_leaves_transient_fields_null() {
        // Given
        GameContext original = GameContext.builder().gameId(1L).build();
        String json = service.serialize(original);

        // When
        GameContext restored = service.deserialize(json);

        // Then — GameEngine.loadContext() is responsible for re-injecting these
        assertThat(restored.getRandomizer()).isNull();
        assertThat(restored.getCurrentState()).isNull();
        assertThat(restored.getAttackPipeline()).isNull();
    }

    @Test
    void deserialize_throws_illegal_state_on_invalid_json() {
        assertThatThrownBy(() -> service.deserialize("{not valid json"))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("Cannot deserialize GameContext");
    }

    @Test
    void deserialize_ignores_unknown_properties() {
        // Given — extra unknown field should not cause failure
        String jsonWithExtra = "{\"gameId\":1,\"unknownField\":\"ignored\"}";

        // When / Then
        GameContext restored = service.deserialize(jsonWithExtra);
        assertThat(restored.getGameId()).isEqualTo(1L);
    }

    // ── round-trip ────────────────────────────────────────────────────────────

    @Test
    void roundtrip_preserves_game_metadata() {
        // Given
        GameContext original = GameContext.builder()
            .gameId(99L)
            .player1Id(1L)
            .player2Id(2L)
            .currentStateName("ATTACK_PHASE")
            .currentTurnPlayerId(1L)
            .turnNumber(10)
            .firstTurn(false)
            .energyAttachedThisTurn(true)
            .retreatedThisTurn(false)
            .finished(false)
            .build();

        // When
        GameContext restored = service.deserialize(service.serialize(original));

        // Then
        assertThat(restored.getGameId()).isEqualTo(original.getGameId());
        assertThat(restored.getPlayer1Id()).isEqualTo(original.getPlayer1Id());
        assertThat(restored.getPlayer2Id()).isEqualTo(original.getPlayer2Id());
        assertThat(restored.getCurrentStateName()).isEqualTo(original.getCurrentStateName());
        assertThat(restored.getCurrentTurnPlayerId()).isEqualTo(original.getCurrentTurnPlayerId());
        assertThat(restored.getTurnNumber()).isEqualTo(original.getTurnNumber());
        assertThat(restored.isEnergyAttachedThisTurn()).isEqualTo(original.isEnergyAttachedThisTurn());
    }

    @Test
    void roundtrip_preserves_game_over_state() {
        // Given
        GameContext original = GameContext.builder()
            .gameId(5L)
            .finished(true)
            .winnerId(1L)
            .loserId(2L)
            .endReason("PRIZE_TAKEN")
            .build();

        // When
        GameContext restored = service.deserialize(service.serialize(original));

        // Then
        assertThat(restored.isFinished()).isTrue();
        assertThat(restored.getWinnerId()).isEqualTo(1L);
        assertThat(restored.getLoserId()).isEqualTo(2L);
        assertThat(restored.getEndReason()).isEqualTo("PRIZE_TAKEN");
    }

    // ── custom ObjectMapper constructor ───────────────────────────────────────

    @Test
    void custom_mapper_constructor_is_used_for_serialization() {
        // Given
        ObjectMapper customMapper = new ObjectMapper();
        GameSnapshotService customService = new GameSnapshotService(customMapper);
        GameContext ctx = GameContext.builder().gameId(3L).build();

        // When / Then — should not throw and should return valid JSON
        String json = customService.serialize(ctx);
        assertThat(json).contains("gameId");
    }
}
