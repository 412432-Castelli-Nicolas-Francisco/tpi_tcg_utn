package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.state.GameState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tests de la fachada {@link TurnManager}: verifican que delega correctamente en la
 * máquina de estados de {@link GameContext} con comportamiento real (transiciones,
 * despacho de acciones, reinicio de flags), no delegación vacía.
 */
class TurnManagerTest {

    private TurnManager turnManager;
    private GameContext context;

    @BeforeEach
    void setUp() {
        turnManager = new TurnManager();
        context = new GameContext();
    }

    @Test
    void transitionTo_runsOnExitAndOnEnter_andUpdatesCurrentPhase() {
        RecordingState phaseA = new RecordingState("DRAW_PHASE");
        RecordingState phaseB = new RecordingState("MAIN_PHASE");

        turnManager.transitionTo(context, phaseA);
        turnManager.transitionTo(context, phaseB);

        assertThat(phaseA.onEnterCalled).isTrue();
        assertThat(phaseA.onExitCalled).isTrue();   // salió al entrar phaseB
        assertThat(phaseB.onEnterCalled).isTrue();
        assertThat(turnManager.currentPhase(context)).isEqualTo("MAIN_PHASE");
    }

    @Test
    void handleAction_isDispatchedToCurrentState() {
        RecordingState phase = new RecordingState("MAIN_PHASE");
        turnManager.transitionTo(context, phase);

        GameAction action = new GameAction(ActionType.END_TURN, 1L, null, null, null, null);
        turnManager.handleAction(context, action);

        assertThat(phase.lastAction).isSameAs(action);
    }

    @Test
    void turnNumber_returnsContextTurn() {
        context.setTurnNumber(7);
        assertThat(turnManager.turnNumber(context)).isEqualTo(7);
    }

    @Test
    void resetTurnFlags_clearsTurnFlags() {
        GameContext ctx = GameContext.builder()
            .energyAttachedThisTurn(true)
            .supporterPlayedThisTurn(true)
            .retreatedThisTurn(true)
            .build();

        turnManager.resetTurnFlags(ctx);

        assertThat(ctx.isEnergyAttachedThisTurn()).isFalse();
        assertThat(ctx.isSupporterPlayedThisTurn()).isFalse();
        assertThat(ctx.isRetreatedThisTurn()).isFalse();
    }

    /** Estado de prueba que registra las llamadas recibidas. */
    private static final class RecordingState implements GameState {
        private final String name;
        private boolean onEnterCalled;
        private boolean onExitCalled;
        private GameAction lastAction;

        private RecordingState(String name) {
            this.name = name;
        }

        @Override
        public void onEnter(GameContext context) {
            onEnterCalled = true;
        }

        @Override
        public void handleAction(GameContext context, GameAction action) {
            lastAction = action;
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
