package ar.edu.utn.frc.tup.piii.game.engine;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class GameEventTest {

    @Test
    void setters_update_event_contract_fields() {
        // Given
        GameEvent event = GameEvent.builder().build();

        // When
        event.setEventType("TURN_START");
        event.setGameId(55L);
        event.setTimestamp("2026-05-25T00:00:00Z");
        event.setPayload(Map.of("playerId", 1L));
        event.setPrivateEvent(true);
        event.setPrivateTargetUserId(1L);

        // Then
        assertThat(event.getEventType()).isEqualTo("TURN_START");
        assertThat(event.getGameId()).isEqualTo(55L);
        assertThat(event.getTimestamp()).isEqualTo("2026-05-25T00:00:00Z");
        assertThat(event.getPayload()).containsEntry("playerId", 1L);
        assertThat(event.isPrivate()).isTrue();
        assertThat(event.getPrivateTargetUserId()).isEqualTo(1L);
    }
}
