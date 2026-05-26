package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GameEngineTest {

    @Test
    void process_action_returns_pending_persistence_failure() {
        // Given
        GameEngine engine = new GameEngine(new CardHandlerRegistry(List.of()));
        GameAction action = new GameAction(ActionType.CONFIRM_DRAW, 1L, null, null, null, null);

        // When
        GameActionResult result = engine.processAction(10L, 1L, action);

        // Then
        assertThat(result.success()).isFalse();
        assertThat(result.error()).isEqualTo("Game engine persistence is pending");
    }

    @Test
    void get_state_returns_null_until_persistence_is_implemented() {
        // Given
        GameEngine engine = new GameEngine(new CardHandlerRegistry(List.of()));

        // When
        Object state = engine.getState(10L, 1L);

        // Then
        assertThat(state).isNull();
    }
}
