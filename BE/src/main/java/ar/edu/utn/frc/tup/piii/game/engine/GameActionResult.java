package ar.edu.utn.frc.tup.piii.game.engine;

import java.util.ArrayList;
import java.util.List;

public record GameActionResult(
    boolean success,
    String error,
    List<GameEvent> events
) {

    public static GameActionResult success(List<GameEvent> events) {
        return new GameActionResult(true, null, events == null ? new ArrayList<>() : events);
    }

    public static GameActionResult failure(String error) {
        return new GameActionResult(false, error, new ArrayList<>());
    }
}
