package ar.edu.utn.frc.tup.piii.game.engine.port;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;

public interface EventPublisherPort {

    void publish(GameEvent event);
}
