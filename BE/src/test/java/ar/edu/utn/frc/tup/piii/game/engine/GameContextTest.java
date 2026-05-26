package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.state.GameState;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class GameContextTest {

    @Test
    void transitionTo_calls_state_methods() {
        // Given
        MockState stateA = new MockState("A");
        MockState stateB = new MockState("B");
        GameContext context = new GameContext();

        // When
        context.transitionTo(stateA);
        context.transitionTo(stateB);

        // Then
        assertThat(stateA.onEnterCalled).isTrue();
        assertThat(stateA.onExitCalled).isTrue();
        assertThat(stateB.onEnterCalled).isTrue();
    }

    @Test
    void resetTurnFlags_resets_action_flags() {
        // Given
        GameContext context = GameContext.builder()
            .energyAttachedThisTurn(true)
            .supporterPlayedThisTurn(true)
            .retreatedThisTurn(true)
            .build();

        // When
        context.resetTurnFlags();

        // Then
        assertThat(context.isEnergyAttachedThisTurn()).isFalse();
        assertThat(context.isSupporterPlayedThisTurn()).isFalse();
        assertThat(context.isRetreatedThisTurn()).isFalse();
    }

    @Test
    void drainEvents_returns_events_in_order_and_clears_queue() {
        // Given
        GameContext context = new GameContext();
        context.enqueueEvent(GameEvent.builder().eventType("FIRST").gameId(1L).build());
        context.enqueueEvent(GameEvent.builder().eventType("SECOND").gameId(1L).build());

        // When
        List<GameEvent> drained = context.drainEvents();

        // Then
        assertThat(drained).extracting(GameEvent::getEventType).containsExactly("FIRST", "SECOND");
        assertThat(context.getPendingEvents()).isEmpty();
    }

    @Test
    void gameEvent_serializes_private_field_with_canonical_name() throws Exception {
        // Given
        GameEvent event = GameEvent.builder()
            .eventType("CARD_DRAWN")
            .gameId(1L)
            .payload(Map.of("cardId", "xy1-1"))
            .privateEvent(true)
            .privateTargetUserId(10L)
            .build();

        // When
        JsonNode json = new ObjectMapper().valueToTree(event);

        // Then
        assertThat(json.get("eventType").asText()).isEqualTo("CARD_DRAWN");
        assertThat(json.get("private").asBoolean()).isTrue();
        assertThat(json.has("privateEvent")).isFalse();
    }

    private static class MockState implements GameState {

        private final String name;
        private boolean onEnterCalled;
        private boolean onExitCalled;

        private MockState(String name) {
            this.name = name;
        }

        @Override
        public void onEnter(GameContext context) {
            onEnterCalled = true;
        }

        @Override
        public void handleAction(GameContext context, GameAction action) {
        }

        @Override
        public void onExit(GameContext context) {
            onExitCalled = true;
        }

        @Override
        public String getName() {
            return name;
        }
    }
}
