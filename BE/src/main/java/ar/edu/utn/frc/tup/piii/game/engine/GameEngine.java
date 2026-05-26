package ar.edu.utn.frc.tup.piii.game.engine;

import org.springframework.stereotype.Service;

@Service
public class GameEngine {

    public GameActionResult processAction(Long gameId, Long playerId, GameAction action) {
        return GameActionResult.failure("Game engine persistence is pending");
    }

    public Object getState(Long gameId, Long requestingPlayerId) {
        return null;
    }
}
