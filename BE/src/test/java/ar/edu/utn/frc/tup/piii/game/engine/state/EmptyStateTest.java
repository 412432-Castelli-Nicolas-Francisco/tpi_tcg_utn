package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EmptyStateTest {

    @Test
    void empty_states_report_names_and_reject_actions() {
        // Given
        GameContext context = new GameContext();
        GameAction action = new GameAction(ActionType.END_TURN, 1L, null, null, null, null);

        // When / Then
        assertUnsupported(new DrawPhaseState(), context, action, "DRAW_PHASE");
        assertUnsupported(new MainPhaseState(), context, action, "MAIN_PHASE");
        assertUnsupported(new AttackPhaseState(), context, action, "ATTACK_PHASE");
        assertUnsupported(new EndPhaseState(), context, action, "END_PHASE");
    }

    private void assertUnsupported(AbstractEmptyState state,
                                   GameContext context,
                                   GameAction action,
                                   String name) {
        state.onEnter(context);
        state.handleAction(context, action);
        state.onExit(context);

        assertThat(state.getName()).isEqualTo(name);
        assertThat(context.getLastResult().success()).isFalse();
        assertThat(context.getLastResult().error()).isEqualTo("Action is not supported in " + name);
    }
}
