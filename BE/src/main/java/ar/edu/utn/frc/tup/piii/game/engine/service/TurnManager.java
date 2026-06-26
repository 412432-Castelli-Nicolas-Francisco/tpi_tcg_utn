package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.state.GameState;
import org.springframework.stereotype.Service;

/**
 * Gestor del turno — punto de entrada unificado (patrón Facade) para el ciclo de
 * turno y las fases del juego de Codemon TCG.
 *
 * <p>No reimplementa la lógica de turno: <b>delega</b> en la máquina de estados que
 * ya la concentra. Las fases del turno son objetos {@link GameState}
 * ({@code DrawPhaseState}, {@code MainPhaseState}, {@code AttackPhaseState},
 * {@code EndPhaseState}, etc., patrón State) y {@link GameContext} mantiene el estado
 * actual y ejecuta las transiciones ({@code onExit}/{@code onEnter}) y el despacho de
 * acciones al estado vigente.
 *
 * <p>Existe para exponer el manejo de turno bajo el nombre del dominio que usa la
 * consigna (RNF-02/04) y dar un único lugar desde donde dirigir el turno. La lógica
 * delegada está cubierta por {@code GameContextTest} y los tests de cada estado de
 * fase ({@code DrawPhaseStateTest}, {@code MainPhaseStateTest}, etc.).
 */
@Service
public class TurnManager {

    /** Nombre de la fase/estado actual del turno (p. ej. {@code "MAIN_PHASE"}). */
    public String currentPhase(GameContext context) {
        return context.getCurrentStateName();
    }

    /** Número de turno actual de la partida. */
    public int turnNumber(GameContext context) {
        return context.getTurnNumber();
    }

    /**
     * Transiciona a una nueva fase/estado del turno: ejecuta el {@code onExit} del
     * estado saliente y el {@code onEnter} del entrante.
     */
    public void transitionTo(GameContext context, GameState newState) {
        context.transitionTo(newState);
    }

    /** Despacha una acción del jugador al estado de turno vigente para que la resuelva. */
    public void handleAction(GameContext context, GameAction action) {
        context.handleAction(action);
    }

    /**
     * Reinicia los flags de turno (energía adjuntada, supporter jugado, retirada)
     * al comenzar un nuevo turno.
     */
    public void resetTurnFlags(GameContext context) {
        context.resetTurnFlags();
    }
}
