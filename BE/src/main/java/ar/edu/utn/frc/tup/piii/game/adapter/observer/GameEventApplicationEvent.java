package ar.edu.utn.frc.tup.piii.game.adapter.observer;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import org.springframework.context.ApplicationEvent;

/**
 * Spring ApplicationEvent wrapper for GameEvent.
 * Published by GameEventPublisher so listeners can react asynchronously.
 */
public class GameEventApplicationEvent extends ApplicationEvent {

    private final GameEvent gameEvent;

    public GameEventApplicationEvent(Object source, GameEvent gameEvent) {
        super(source);
        this.gameEvent = gameEvent;
    }

    public GameEvent getGameEvent() {
        return gameEvent;
    }
}
